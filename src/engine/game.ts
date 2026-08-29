/**
 * The simulation itself: starting a life, applying an outcome, and the year
 * tick that moves it forward.
 *
 * Pure TypeScript. Nothing here knows about React, `localStorage`, or the
 * clock. A test can run a life from birth to death in a millisecond, which is
 * the whole reason the boundary is drawn here.
 */

import { ID_PREFIX, RECENT_EVENT_MEMORY, SAVE_VERSION } from './constants';
import { rollDeath } from './death';
import { availableChoices, isEligible, selectEvents, yearEventCount } from './events';
import {
  RETIREMENT_AGE,
  annualIncome,
  costOfLiving,
  isJobOpen,
} from './money';
import {
  ageRelationships,
  bereavementOutcome,
  createFamily,
  findInteraction,
} from './relationships';
import { createRng } from './rng';
import { applyStatDeltas, clampScore, driftStats } from './stats';
import type {
  Character,
  Content,
  EventOutcome,
  GameEvent,
  GameState,
  Job,
  JobOp,
  LogTone,
  NamePool,
  RNG,
  Relationship,
  RelationshipOp,
} from './types';

// ---------------------------------------------------------------------------
// Ids
// ---------------------------------------------------------------------------

/**
 * Hands out ids from the counter carried in game state.
 *
 * Ids cannot come from `crypto.randomUUID()` or a timestamp: either would make
 * two runs of the same seed produce different saves, and replay is the point.
 */
class IdSource {
  private counter: number;

  constructor(start: number) {
    this.counter = start;
  }

  take(prefix: string): string {
    const id = `${prefix}-${this.counter}`;
    this.counter += 1;
    return id;
  }

  get next(): number {
    return this.counter;
  }
}

// ---------------------------------------------------------------------------
// Starting a life
// ---------------------------------------------------------------------------

export interface NewGameOptions {
  readonly seed: number;
  /** The year the character is born. Passed in, because the engine has no clock. */
  readonly startYear: number;
  readonly names: NamePool;
  readonly country: string;
}

/** Draws exactly six numbers, in a fixed order. */
function rollStats(rng: RNG): Character['stats'] {
  // A newborn is healthy and content. Smarts and looks are the roll of the
  // dice, averaged across two draws so extremes are rarer than the middle.
  const health = rng.int(70, 100);
  const happiness = rng.int(50, 80);
  const smarts = Math.round((rng.int(10, 90) + rng.int(10, 90)) / 2);
  const looks = Math.round((rng.int(10, 90) + rng.int(10, 90)) / 2);
  return { health, happiness, smarts, looks };
}

/**
 * Create a fresh life.
 *
 * The returned state is a complete, valid save: the caller can serialise it
 * immediately or start calling `advanceYear`.
 */
export function newGame(options: NewGameOptions): GameState {
  const rng = createRng(options.seed);
  const ids = new IdSource(1);

  const gender = rng.chance(0.5) ? 'male' : 'female';
  const firstName = rng.pick(
    gender === 'male' ? options.names.male : options.names.female,
  );
  const surname = rng.pick(options.names.surnames);
  const stats = rollStats(rng);
  const family = createFamily(rng, options.names, surname);

  const character: Character = {
    id: ids.take(ID_PREFIX.character),
    name: `${firstName} ${surname}`,
    gender,
    birthYear: options.startYear,
    age: 0,
    country: options.country,
    stats,
    money: 0,
    job: null,
    education: 'none',
    relationships: family.map((person) => ({
      id: ids.take(ID_PREFIX.relationship),
      name: person.name,
      type: person.type,
      gender: person.gender,
      age: person.age,
      closeness: clampScore(person.closeness),
      alive: true,
    })),
    alive: true,
    causeOfDeath: null,
  };

  const openingLine = {
    id: ids.take(ID_PREFIX.log),
    year: options.startYear,
    age: 0,
    text: `You were born ${gender === 'male' ? 'a boy' : 'a girl'} in ${options.country}, and named ${firstName} ${surname}.`,
    tone: 'neutral' as LogTone,
    milestone: true,
  };

  return {
    saveVersion: SAVE_VERSION,
    seed: options.seed,
    rngState: rng.state(),
    currentYear: options.startYear,
    character,
    log: [openingLine],
    firedEventIds: [],
    recentEventIds: [],
    peakMoney: 0,
    yearsWorked: 0,
    yearsInDebt: 0,
    interactedThisYear: [],
    pendingChoice: null,
    nextEntityId: ids.next,
  };
}

// ---------------------------------------------------------------------------
// Applying an outcome
// ---------------------------------------------------------------------------

function applyRelationshipOps(
  relationships: readonly Relationship[],
  ops: readonly RelationshipOp[],
  ids: IdSource,
): readonly Relationship[] {
  let next = relationships;

  for (const op of ops) {
    switch (op.kind) {
      case 'add':
        next = [
          ...next,
          {
            id: ids.take(ID_PREFIX.relationship),
            name: op.relationship.name,
            type: op.relationship.type,
            gender: op.relationship.gender,
            age: op.relationship.age,
            closeness: clampScore(op.relationship.closeness),
            alive: true,
          },
        ];
        break;

      case 'closeness':
        next = next.map((person) =>
          person.id === op.id
            ? { ...person, closeness: clampScore(person.closeness + op.delta) }
            : person,
        );
        break;

      case 'kill':
        next = next.map((person) =>
          person.id === op.id ? { ...person, alive: false } : person,
        );
        break;

      case 'remove':
        next = next.filter((person) => person.id !== op.id);
        break;
    }
  }

  return next;
}

function applyJobOp(job: Job | null, op: JobOp): Job | null {
  switch (op.kind) {
    case 'set':
      return op.job;
    case 'quit':
      return null;
    case 'raise':
      // A raise with no job is a content bug that a `available` guard should
      // have caught. Ignoring it loses a line of flavour; throwing would end
      // somebody's life mid-year. The lesser harm wins.
      return job === null ? null : { ...job, salary: job.salary + op.amount };
  }
}

/**
 * Apply one outcome and write its line to the log.
 *
 * The single place where an `EventOutcome` becomes a state change. Content
 * describes what should happen; only this function makes it happen.
 *
 * An outcome with empty `text` changes state silently. That is the normal shape
 * for a plain informational event, where the event's own sentence is the line
 * and the outcome only carries the numbers.
 */
export function applyOutcome(state: GameState, outcome: EventOutcome): GameState {
  const ids = new IdSource(state.nextEntityId);
  const character = state.character;

  const stats = outcome.statDeltas
    ? applyStatDeltas(character.stats, outcome.statDeltas)
    : character.stats;

  const money = character.money + (outcome.moneyDelta ?? 0);

  const relationships = outcome.relationshipOps
    ? applyRelationshipOps(character.relationships, outcome.relationshipOps, ids)
    : character.relationships;

  const job = outcome.job ? applyJobOp(character.job, outcome.job) : character.job;

  // Health reaching zero is itself fatal, so an outcome that empties the bar
  // kills without needing to say `death` as well.
  const cause = outcome.death ?? (stats.health <= 0 ? 'declining health' : null);

  const nextCharacter: Character = {
    ...character,
    stats,
    money,
    relationships,
    job,
    education: outcome.education ?? character.education,
    alive: cause === null,
    causeOfDeath: cause,
  };

  const line = outcome.text.trim();
  const log =
    line === ''
      ? state.log
      : [
          ...state.log,
          {
            id: ids.take(ID_PREFIX.log),
            year: state.currentYear,
            age: character.age,
            text: outcome.text,
            tone: outcome.tone,
            milestone: outcome.milestone ?? false,
          },
        ];

  return {
    ...state,
    character: nextCharacter,
    log,
    peakMoney: Math.max(state.peakMoney, money),
    nextEntityId: ids.next,
  };
}

/** Append a line to the log without changing anything else. */
export function appendLog(
  state: GameState,
  text: string,
  tone: LogTone,
  milestone = false,
): GameState {
  const ids = new IdSource(state.nextEntityId);
  return {
    ...state,
    log: [
      ...state.log,
      {
        id: ids.take(ID_PREFIX.log),
        year: state.currentYear,
        age: state.character.age,
        text,
        tone,
        milestone,
      },
    ],
    nextEntityId: ids.next,
  };
}

// ---------------------------------------------------------------------------
// The year tick
// ---------------------------------------------------------------------------

function ageUp(state: GameState): GameState {
  return {
    ...state,
    currentYear: state.currentYear + 1,
    character: { ...state.character, age: state.character.age + 1 },
    // A new year returns everyone to being worth talking to again.
    interactedThisYear: [],
  };
}

/**
 * A year passing for everyone else.
 *
 * Runs before the character's own events, so a bereavement is already in the
 * log when the year's event fires and can be reacted to by a `condition`.
 */
function applyRelationshipYear(state: GameState, rng: RNG): GameState {
  const { relationships, deaths } = ageRelationships(state.character.relationships, rng);

  let next: GameState = {
    ...state,
    character: { ...state.character, relationships },
  };

  for (const death of deaths) {
    next = applyOutcome(next, bereavementOutcome(death.person, death.text));
  }

  return next;
}

/** The slow background change that happens whether or not anything occurs. */
function applyDrift(state: GameState, rng: RNG): GameState {
  const deltas = driftStats(state.character.stats, state.character.age, rng);
  return {
    ...state,
    character: {
      ...state.character,
      stats: applyStatDeltas(state.character.stats, deltas),
    },
  };
}

function applyMortality(state: GameState, rng: RNG): GameState {
  const cause = rollDeath(state.character, rng);
  if (cause === null) return state;
  return {
    ...state,
    character: { ...state.character, alive: false, causeOfDeath: cause },
  };
}

/**
 * Write the closing line, once.
 *
 * A life can end in four places — the mortality roll, an event, a choice, or a
 * year the character could not afford — and the first version of this code let
 * two of them end it in silence. Every one of those paths now finishes here, so
 * there is exactly one sentence and exactly one place it can go missing from.
 *
 * Callers must have checked that the character was alive on entry.
 */
function announceDeathIfNeeded(state: GameState): GameState {
  if (state.character.alive) return state;
  const cause = state.character.causeOfDeath ?? 'causes nobody could name';
  return appendLog(
    state,
    `You died at ${state.character.age} of ${cause}.`,
    'negative',
    true,
  );
}

/** Remember that an event has fired, without ever growing a duplicate. */
function remember(state: GameState, eventId: string): GameState {
  if (state.firedEventIds.includes(eventId)) return state;
  return { ...state, firedEventIds: [...state.firedEventIds, eventId] };
}

/**
 * Earn, spend, and see whether the year balanced.
 *
 * Runs before the year's events, so an event asking about money is asking about
 * this year's money. The routine movement is silent — only the notable moments
 * reach the log.
 */
function applyFinances(state: GameState): GameState {
  let next = state;

  if (next.character.job !== null && next.character.age >= RETIREMENT_AGE) {
    const years = next.character.job.yearsHeld;
    next = appendLog(
      { ...next, character: { ...next.character, job: null } },
      `You retired at ${next.character.age}, after ${years} years in the job.`,
      'neutral',
      true,
    );
  }

  const income = annualIncome(next.character);
  const costs = costOfLiving(next.character);
  const money = next.character.money + income - costs;
  const job = next.character.job;
  const yearsInDebt = next.yearsInDebt + (money < 0 ? 1 : 0);

  next = {
    ...next,
    character: {
      ...next.character,
      money,
      job: job === null ? null : { ...job, yearsHeld: job.yearsHeld + 1 },
    },
    peakMoney: Math.max(next.peakMoney, money),
    yearsWorked: next.yearsWorked + (job === null ? 0 : 1),
    yearsInDebt,
  };

  // Debt is allowed to happen and allowed to persist, and it costs something
  // every year it lasts. It is only *said* on the year it starts and every
  // fifth year after that: thirty identical lines is not reporting, it is
  // noise, and the balance is on screen in red the entire time.
  if (money < 0) {
    const worthSaying = yearsInDebt === 1 || yearsInDebt % 5 === 0;
    next = applyOutcome(next, {
      text: worthSaying
        ? 'You could not cover what the year cost, and the shortfall went onto the pile.'
        : '',
      tone: 'negative',
      statDeltas: { happiness: -5, health: -1 },
    });
  }

  return next;
}

/**
 * Roll this year's events.
 *
 * Informational events resolve first, all of them; a choice event is parked
 * last and stops the year there until the player answers — see `resolveChoice`.
 *
 * The order is not cosmetic. An earlier version parked the choice as soon as it
 * came up and carried on with the rest of the year, which meant an
 * informational event could fire *after* the modal was written and pull the
 * ground out from under it: a question about a friend, answered in a year where
 * a later line had already buried them. Nothing fires after the modal now.
 *
 * At most one choice a year, because a queue of modals is a worse experience
 * than a dropped event.
 */
function runEvents(state: GameState, content: Content, rng: RNG): GameState {
  const picked = selectEvents(state, content.events, rng, yearEventCount(rng));
  let next = state;

  for (const event of picked) {
    if (event.choices) continue;
    if (!next.character.alive) break;

    // Selection filtered against the state at the start of the year, and the
    // first event of a year can invalidate the second: an event that needs a
    // living friend must not fire in the same year the last one died.
    // Re-checking here makes `condition` a promise kept at the moment of
    // firing rather than a guess made a moment earlier.
    if (!isEligible(next, event)) continue;

    const produce = event.outcome;
    if (!produce) continue;

    // The event's own sentence sets the scene; the outcome adds a second line
    // only when the content wrote one, which is how a branch reads as a branch.
    next = remember(next, event.id);
    next = appendLog(next, event.text(next), 'neutral');
    next = applyOutcome(next, produce(next, rng));
  }

  const question = picked.find((event) => event.choices !== undefined);
  if (question && next.character.alive && isEligible(next, question)) {
    next = remember(
      { ...next, pendingChoice: { eventId: question.id, text: question.text(next) } },
      question.id,
    );
  }

  // Updated once everything is done: the re-checks above read this list, and
  // adding this year's draws before them would make every one ineligible. The
  // window holds roughly two years, long enough that a repeat reads as a
  // recurrence rather than as a bug.
  return {
    ...next,
    recentEventIds: [...picked.map((event) => event.id), ...state.recentEventIds].slice(
      0,
      RECENT_EVENT_MEMORY,
    ),
  };
}

/**
 * Close out the year: the mortality roll, and nothing else yet.
 *
 * Split out because a year can end in two places — straight through
 * `advanceYear`, or later in `resolveChoice` once the player has answered.
 */
function finalizeYear(state: GameState, rng: RNG): GameState {
  if (!state.character.alive) return state;
  return applyMortality(state, rng);
}

/**
 * Advance the life by one year.
 *
 * Returns the state unchanged when the character is dead or a choice is still
 * open. Refusing rather than throwing keeps a mis-ordered call from ending
 * somebody's playthrough; the store disables the button, and this is the belt
 * to that pair of braces.
 */
export function advanceYear(state: GameState, content: Content): GameState {
  if (!state.character.alive || state.pendingChoice !== null) return state;

  const rng = createRng(state.rngState);

  let next = ageUp(state);
  next = applyDrift(next, rng);
  next = applyRelationshipYear(next, rng);
  next = applyFinances(next);
  next = runEvents(next, content, rng);
  if (next.pendingChoice === null) next = finalizeYear(next, rng);
  next = announceDeathIfNeeded(next);

  return { ...next, rngState: rng.state() };
}

/**
 * Answer the open choice and finish the year.
 *
 * @param index Position in the list `availableChoices` returns, which is what
 *   the interface renders. Indexing the raw `choices` array would drift the
 *   moment a guard hid an option.
 */
export function resolveChoice(
  state: GameState,
  content: Content,
  index: number,
): GameState {
  const pending = state.pendingChoice;
  if (pending === null || !state.character.alive) return state;

  const event: GameEvent | undefined = content.events.find(
    (candidate) => candidate.id === pending.eventId,
  );
  const cleared: GameState = { ...state, pendingChoice: null };
  const rng = createRng(state.rngState);

  // The event behind the modal can genuinely be missing: a save made in one
  // version, opened after that event was renamed or removed. Close the modal
  // and let the life continue rather than trapping the player in it.
  if (!event || !event.choices) {
    const recovered = appendLog(
      cleared,
      'The moment passed before you decided.',
      'neutral',
    );
    return {
      ...announceDeathIfNeeded(finalizeYear(recovered, rng)),
      rngState: rng.state(),
    };
  }

  const choice = availableChoices(cleared, event)[index];
  if (!choice) return state;

  let next = appendLog(cleared, pending.text, 'neutral');
  next = applyOutcome(next, choice.effect(next, rng));
  next = finalizeYear(next, rng);
  next = announceDeathIfNeeded(next);

  return { ...next, rngState: rng.state() };
}

// ---------------------------------------------------------------------------
// Interacting with someone
// ---------------------------------------------------------------------------

/** Is this person available to talk to right now, and if not, why not. */
export function interactionBlockedReason(
  state: GameState,
  person: Relationship,
): string | null {
  if (!state.character.alive) return 'This life has ended.';
  if (state.pendingChoice !== null) return 'Answer the open decision first.';
  if (!person.alive) return `${person.name} has died.`;
  if (state.interactedThisYear.includes(person.id)) {
    return 'You have already seen them this year.';
  }
  return null;
}

/**
 * Spend the year's one interaction with somebody.
 *
 * Returns the state unchanged whenever the action is not allowed, for the same
 * reason `advanceYear` does: the interface already prevents it, and a thrown
 * error in a game loop costs a playthrough.
 */
export function interact(
  state: GameState,
  relationshipId: string,
  interactionId: string,
): GameState {
  const person = state.character.relationships.find(
    (candidate) => candidate.id === relationshipId,
  );
  if (!person || interactionBlockedReason(state, person) !== null) return state;

  const interaction = findInteraction(interactionId);
  if (!interaction || interaction.cost > state.character.money) return state;

  const rng = createRng(state.rngState);
  const next = announceDeathIfNeeded(
    applyOutcome(state, interaction.effect(person, rng)),
  );

  return {
    ...next,
    interactedThisYear: [...next.interactedThisYear, person.id],
    rngState: rng.state(),
  };
}

// ---------------------------------------------------------------------------
// Work
// ---------------------------------------------------------------------------

/**
 * Take a job that is open to the character.
 *
 * No interview, no notice period: v1 keeps the hiring model to "you meet the
 * requirements or you do not", and puts the difficulty in the requirements.
 */
export function takeJob(state: GameState, content: Content, jobId: string): GameState {
  if (!state.character.alive || state.pendingChoice !== null) return state;

  const definition = content.jobs.find((candidate) => candidate.id === jobId);
  if (!definition || !isJobOpen(state, definition)) return state;
  if (state.character.job?.definitionId === definition.id) return state;

  return applyOutcome(state, {
    // The title sits after a colon rather than after an article: "a
    // electrician" is the kind of sentence a template writes and a person
    // never does.
    text: `You took a new job: ${definition.title}.`,
    tone: 'positive',
    milestone: true,
    statDeltas: { happiness: 3 },
    job: {
      kind: 'set',
      job: {
        definitionId: definition.id,
        title: definition.title,
        salary: definition.salary,
        yearsHeld: 0,
      },
    },
  });
}

/** Leave the current job, with nothing lined up. */
export function quitJob(state: GameState): GameState {
  if (!state.character.alive || state.character.job === null) return state;
  if (state.pendingChoice !== null) return state;

  return applyOutcome(state, {
    text: 'You handed in your notice.',
    tone: 'neutral',
    statDeltas: { happiness: -2 },
    job: { kind: 'quit' },
  });
}
