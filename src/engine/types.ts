/**
 * The domain contract.
 *
 * Every other module in the project depends on this file, and this file depends
 * on nothing. No React, no content data, no browser APIs. If a rule about what
 * the game *is* needs a home, it belongs here.
 *
 * Everything is `readonly`. State transitions produce new objects rather than
 * editing old ones, so a save is always a snapshot that can be replayed.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export type Gender = 'male' | 'female';

/** The four stats. Every stat is an integer clamped to STAT_MIN..STAT_MAX. */
export type StatKey = 'health' | 'happiness' | 'smarts' | 'looks';

export type Stats = Readonly<Record<StatKey, number>>;

/** A partial set of stat changes, in points. Negative lowers the stat. */
export type StatDeltas = Readonly<Partial<Record<StatKey, number>>>;

/** How a log line reads to the player. Drives colour in the UI, nothing else. */
export type LogTone = 'positive' | 'negative' | 'neutral';

/**
 * Schooling progress. A single ordered stage rather than a set of booleans,
 * because the character is only ever in one of them.
 */
export type EducationStage =
  | 'none'
  | 'primary'
  | 'secondary'
  | 'highSchool'
  | 'university'
  | 'graduated'
  | 'droppedOut';

export type RelationshipType =
  | 'mother'
  | 'father'
  | 'sibling'
  | 'friend'
  | 'partner'
  | 'child';

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------

export interface Relationship {
  readonly id: string;
  readonly name: string;
  readonly type: RelationshipType;
  /**
   * Present so the game can say "your brother" rather than "your sibling".
   * A relation word is a whole word in most languages, and a stem plus a
   * suffix is not translatable.
   */
  readonly gender: Gender;
  readonly age: number;
  /** 0 = estranged, 100 = inseparable. */
  readonly closeness: number;
  readonly alive: boolean;
}

/**
 * A job the character currently holds.
 *
 * `title` and `salary` are copied out of the content definition rather than
 * looked up on read. A save made in one version must still render in the next,
 * even if that job definition was later renamed or removed.
 */
export interface Job {
  readonly definitionId: string;
  readonly title: string;
  /** Gross annual salary, in the game's single abstract currency. */
  readonly salary: number;
  readonly yearsHeld: number;
}

export interface Character {
  readonly id: string;
  readonly name: string;
  readonly gender: Gender;
  readonly birthYear: number;
  readonly age: number;
  readonly country: string;
  readonly stats: Stats;
  readonly money: number;
  readonly job: Job | null;
  readonly education: EducationStage;
  readonly relationships: readonly Relationship[];
  readonly alive: boolean;
  readonly causeOfDeath: string | null;
}

export interface LogEntry {
  readonly id: string;
  readonly year: number;
  readonly age: number;
  readonly text: string;
  readonly tone: LogTone;
  /**
   * A moment worth remembering, picked out on the summary screen.
   *
   * Marked at the source rather than guessed at the end: the alternative is
   * matching the text of a line to decide whether it mattered, which breaks the
   * first time somebody rewrites a sentence.
   */
  readonly milestone: boolean;
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

/**
 * A choice event waiting on the player. While this is non-null the engine
 * refuses to advance the year, so the modal cannot be skipped.
 */
export interface PendingChoice {
  readonly eventId: string;
  readonly text: string;
}

export interface GameState {
  /** Bumped whenever the shape below changes. See `migrateSave`. */
  readonly saveVersion: number;

  /** The seed the life started from. Shown in the UI so a life can be re-run. */
  readonly seed: number;
  /** Current PRNG state. Same seed plus same choices reproduces the same life. */
  readonly rngState: number;

  readonly currentYear: number;
  readonly character: Character;
  readonly log: readonly LogEntry[];

  /** Ids of `once` events that already fired, so they cannot repeat. */
  readonly firedEventIds: readonly string[];

  /**
   * Ids drawn during the year just lived. Excluded from next year's draw, so
   * the same sentence never appears two years running — which reads as a bug
   * even when the weights allow it.
   */
  readonly recentEventIds: readonly string[];

  /** Highest money ever held, for the death summary. Never decreases. */
  readonly peakMoney: number;

  /**
   * Counters the summary needs and the log cannot give back. Both are cheap to
   * keep and impossible to recover afterwards without parsing prose.
   */
  readonly yearsWorked: number;
  readonly yearsInDebt: number;

  /**
   * Ids of people already spoken to this year. One interaction per person per
   * year: without the limit, the best play is to press "spend time" until every
   * bar reads 100, which is not a decision.
   */
  readonly interactedThisYear: readonly string[];

  readonly pendingChoice: PendingChoice | null;

  /**
   * Counter behind every generated id. Ids must come from game state, not from
   * `crypto.randomUUID()` or a timestamp, or the same seed would stop
   * reproducing the same life.
   */
  readonly nextEntityId: number;
}

// ---------------------------------------------------------------------------
// Randomness
// ---------------------------------------------------------------------------

/**
 * A seeded random source. The engine builds one from `GameState.rngState` at
 * the start of a tick and writes `state()` back at the end.
 *
 * This is the only source of randomness allowed in `src/engine` and
 * `src/content`. `Math.random()` is banned in both.
 */
export interface RNG {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform integer in [min, max], both inclusive. */
  int(min: number, max: number): number;
  /** True with probability `p` (0..1). */
  chance(p: number): boolean;
  /** Uniform pick. Throws on an empty list rather than returning undefined. */
  pick<T>(items: readonly T[]): T;
  /** Weighted pick. Items weighing <= 0 are skipped. Throws if none remain. */
  weighted<T>(items: readonly T[], weightOf: (item: T) => number): T;
  /** Current internal state, for saving. */
  state(): number;
}

// ---------------------------------------------------------------------------
// Event outcomes
// ---------------------------------------------------------------------------

/** A relationship the engine should create. The engine assigns the id. */
export interface NewRelationship {
  readonly name: string;
  readonly type: RelationshipType;
  readonly gender: Gender;
  readonly age: number;
  readonly closeness: number;
}

export type RelationshipOp =
  | { readonly kind: 'add'; readonly relationship: NewRelationship }
  | { readonly kind: 'closeness'; readonly id: string; readonly delta: number }
  | { readonly kind: 'kill'; readonly id: string }
  | { readonly kind: 'remove'; readonly id: string };

export type JobOp =
  | { readonly kind: 'set'; readonly job: Job }
  | { readonly kind: 'raise'; readonly amount: number }
  | { readonly kind: 'quit' };

/**
 * What an event or a choice did.
 *
 * A declarative description of a change, never the change itself. An outcome is
 * data, so it can be logged, compared in a test, and applied by exactly one
 * function (`applyOutcome`). Content cannot mutate state even by accident,
 * because content is never handed anything mutable.
 */
export interface EventOutcome {
  /** The line written to the life log. One whole sentence, not fragments. */
  readonly text: string;
  readonly tone: LogTone;
  readonly statDeltas?: StatDeltas;
  readonly moneyDelta?: number;
  readonly relationshipOps?: readonly RelationshipOp[];
  readonly job?: JobOp;
  readonly education?: EducationStage;
  /** Marks the resulting log line as a moment for the summary screen. */
  readonly milestone?: boolean;
  /** Ends the life this tick, with this cause shown on the summary screen. */
  readonly death?: string;
}

// ---------------------------------------------------------------------------
// Content the engine is handed
// ---------------------------------------------------------------------------

/**
 * The names a life can be built from. Passed into the engine rather than
 * imported by it, so the engine stays free of content and a test can supply a
 * pool of one name.
 */
export interface NamePool {
  readonly male: readonly string[];
  readonly female: readonly string[];
  readonly surnames: readonly string[];
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export interface Choice {
  readonly label: string;
  /** Hides the option, e.g. a purchase the character cannot afford. */
  readonly available?: (state: GameState) => boolean;
  /** Pure. Reads state and rng, returns an outcome, changes nothing. */
  readonly effect: (state: GameState, rng: RNG) => EventOutcome;
}

/**
 * One piece of content.
 *
 * Events are data: the engine filters and weighs them without ever naming one.
 * Adding an event means adding an object to a file in `src/content/events`, and
 * nothing else.
 */
export interface GameEvent {
  readonly id: string;
  /** Relative likelihood among the eligible events. Higher fires more often. */
  readonly weight: number;
  readonly minAge?: number;
  readonly maxAge?: number;
  /** Can fire at most once per life. */
  readonly once?: boolean;
  readonly condition?: (state: GameState) => boolean;
  readonly text: (state: GameState) => string;
  /**
   * Absent means the event is informational and resolves immediately through
   * `outcome`. Present means it blocks the year behind a modal.
   */
  readonly choices?: readonly Choice[];
  /** Required when `choices` is absent, ignored when it is present. */
  readonly outcome?: (state: GameState, rng: RNG) => EventOutcome;
}

/**
 * A job the world offers, as opposed to one the character holds.
 *
 * Content: the salaries and the ladder are authored numbers. `Job` is the
 * snapshot written into the save when one of these is taken.
 */
export interface JobDefinition {
  readonly id: string;
  readonly title: string;
  /** Gross annual salary. */
  readonly salary: number;
  readonly minAge: number;
  readonly maxAge?: number;
  readonly minSmarts?: number;
  /** The lowest education stage that qualifies. */
  readonly minEducation?: EducationStage;
  /** Shown to the player, and how teenage work is separated from a career. */
  readonly partTime?: boolean;
}

/**
 * Everything the engine needs from `src/content`, handed in rather than
 * imported. The engine holds no reference to a specific event, job, or name,
 * which is what lets a test run a life on three events of its own.
 */
/**
 * A life read back as a whole, once it is over.
 *
 * Ribbons are evaluated against this rather than against `GameState`, so a rule
 * is one readable line — `summary.peakMoney > 500000` — instead of a walk over
 * the log. Everything a rule could reasonably want is computed once, here.
 */
export interface LifeSummary {
  readonly name: string;
  readonly birthYear: number;
  readonly deathYear: number;
  readonly ageAtDeath: number;
  readonly causeOfDeath: string;
  readonly finalStats: Stats;
  readonly finalMoney: number;
  readonly peakMoney: number;
  readonly education: EducationStage;
  readonly lastJob: Job | null;
  readonly yearsWorked: number;
  readonly yearsInDebt: number;
  /** The person they were closest to, alive or not. */
  readonly closest: Relationship | null;
  readonly peopleKnown: number;
  readonly peopleLost: number;
  readonly milestones: readonly LogEntry[];
}

/**
 * A ribbon awarded on the summary screen.
 *
 * Data, exactly like an event: the engine sorts and awards, and never names
 * one. Adding a ribbon means adding an object to `src/content/ribbons.ts`.
 */
export interface RibbonDefinition {
  readonly id: string;
  readonly title: string;
  /** One sentence saying why this life earned it. */
  readonly description: string;
  /** Higher wins when more ribbons qualify than the screen will show. */
  readonly priority: number;
  readonly earned: (summary: LifeSummary) => boolean;
}

export interface Content {
  readonly events: readonly GameEvent[];
  readonly jobs: readonly JobDefinition[];
  readonly ribbons: readonly RibbonDefinition[];
}
