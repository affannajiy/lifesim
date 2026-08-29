/**
 * The people in a life: who is there at the start, how they age, and the four
 * things you can do with one of them in a year.
 *
 * **Where prose lives.** Content owns *authored* variety — events, jobs,
 * ribbons. The engine owns *systemic* lines: the birth, the death, and the four
 * interactions below. Both write whole sentences with the name passed in as a
 * parameter; neither builds a sentence out of fragments.
 */

import { annualDeathRisk } from './death';
import type {
  EventOutcome,
  Gender,
  NamePool,
  NewRelationship,
  RNG,
  Relationship,
} from './types';

// ---------------------------------------------------------------------------
// Naming the relation
// ---------------------------------------------------------------------------

/**
 * How the character would refer to this person.
 *
 * A whole word per case rather than a stem plus a suffix, so a translator gets
 * a real word to translate.
 */
export function relationLabel(person: Relationship): string {
  switch (person.type) {
    case 'mother':
      return 'mother';
    case 'father':
      return 'father';
    case 'sibling':
      return person.gender === 'male' ? 'brother' : 'sister';
    case 'child':
      return person.gender === 'male' ? 'son' : 'daughter';
    case 'partner':
      return 'partner';
    case 'friend':
      return 'friend';
  }
}

// ---------------------------------------------------------------------------
// The family you are born into
// ---------------------------------------------------------------------------

/** Assumed health for an NPC, who has no stats of their own. */
const NPC_HEALTH = 62;

function firstName(rng: RNG, names: NamePool, gender: Gender): string {
  return rng.pick(gender === 'male' ? names.male : names.female);
}

/**
 * Two parents and up to two older siblings.
 *
 * Draws a fixed number of values for the parents and then a variable number for
 * the siblings, all from the same generator, so a seed produces one family.
 */
export function createFamily(
  rng: RNG,
  names: NamePool,
  surname: string,
): readonly NewRelationship[] {
  const family: NewRelationship[] = [
    {
      name: `${firstName(rng, names, 'female')} ${surname}`,
      type: 'mother',
      gender: 'female',
      age: rng.int(20, 40),
      closeness: rng.int(60, 90),
    },
    {
      name: `${firstName(rng, names, 'male')} ${surname}`,
      type: 'father',
      gender: 'male',
      age: rng.int(20, 45),
      closeness: rng.int(55, 88),
    },
  ];

  const siblings = rng.int(0, 2);
  for (let i = 0; i < siblings; i += 1) {
    const gender: Gender = rng.chance(0.5) ? 'male' : 'female';
    family.push({
      name: `${firstName(rng, names, gender)} ${surname}`,
      type: 'sibling',
      gender,
      age: rng.int(1, 8),
      closeness: rng.int(35, 80),
    });
  }

  return family;
}

// ---------------------------------------------------------------------------
// A year passing for everyone else
// ---------------------------------------------------------------------------

export interface RelationshipYear {
  readonly relationships: readonly Relationship[];
  /** One line per person who died, ready for the log. */
  readonly deaths: readonly { person: Relationship; text: string }[];
}

/**
 * Age every living person by a year and roll for their death.
 *
 * Exactly one draw per living person, in list order, so the sequence depends
 * only on who is alive — never on a branch taken elsewhere in the year.
 */
export function ageRelationships(
  relationships: readonly Relationship[],
  rng: RNG,
): RelationshipYear {
  const next: Relationship[] = [];
  const deaths: { person: Relationship; text: string }[] = [];

  for (const person of relationships) {
    if (!person.alive) {
      next.push(person);
      continue;
    }

    const aged: Relationship = { ...person, age: person.age + 1 };
    if (rng.chance(annualDeathRisk(aged.age, NPC_HEALTH))) {
      const dead: Relationship = { ...aged, alive: false };
      next.push(dead);
      deaths.push({
        person: dead,
        text: `${dead.name}, your ${relationLabel(dead)}, died at ${dead.age}.`,
      });
    } else {
      next.push(aged);
    }
  }

  return { relationships: next, deaths };
}

/**
 * What losing someone costs, scaled by how close you were.
 *
 * A distant parent is still a loss; an inseparable one is a much larger one.
 */
export function bereavementOutcome(person: Relationship, text: string): EventOutcome {
  const weight = person.closeness / 100;
  return {
    text,
    tone: 'negative',
    milestone: true,
    statDeltas: {
      happiness: -Math.round(6 + weight * 18),
      health: -Math.round(weight * 3),
    },
  };
}

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------

export type InteractionId = 'spendTime' | 'compliment' | 'argue' | 'gift';

/** What a gift costs. Money the character does not have hides the option. */
export const GIFT_COST = 150;

export interface Interaction {
  readonly id: InteractionId;
  readonly label: string;
  /** Shown under the label so the cost is never a surprise. */
  readonly note?: string;
  readonly cost: number;
  readonly effect: (person: Relationship, rng: RNG) => EventOutcome;
}

/**
 * The four things a year allows with one person.
 *
 * Each is a genuine trade rather than a free win: arguing is the only way to
 * spend closeness, and a gift buys it with money. One interaction per person
 * per year, enforced by the caller — without that limit the optimal play is to
 * click "spend time" until every bar reads 100.
 */
export const INTERACTIONS: readonly Interaction[] = [
  {
    id: 'spendTime',
    label: 'Spend time together',
    cost: 0,
    effect: (person, rng) => ({
      text: `You spent an afternoon with ${person.name}, and neither of you checked the time.`,
      tone: 'positive',
      statDeltas: { happiness: rng.int(1, 3) },
      relationshipOps: [{ kind: 'closeness', id: person.id, delta: rng.int(3, 8) }],
    }),
  },
  {
    id: 'compliment',
    label: 'Say something kind',
    cost: 0,
    effect: (person, rng) => ({
      text: `You told ${person.name} something you had been meaning to say for a while.`,
      tone: 'positive',
      statDeltas: { happiness: 1 },
      relationshipOps: [{ kind: 'closeness', id: person.id, delta: rng.int(1, 5) }],
    }),
  },
  {
    id: 'argue',
    label: 'Have it out with them',
    cost: 0,
    effect: (person, rng) => ({
      text: `You said what you actually thought to ${person.name}, and it did not go well.`,
      tone: 'negative',
      statDeltas: { happiness: -rng.int(1, 4) },
      relationshipOps: [{ kind: 'closeness', id: person.id, delta: -rng.int(5, 12) }],
    }),
  },
  {
    id: 'gift',
    label: 'Buy them something',
    note: `Costs ${GIFT_COST}`,
    cost: GIFT_COST,
    effect: (person, rng) => ({
      text: `You bought ${person.name} something they had mentioned once, months ago.`,
      tone: 'positive',
      statDeltas: { happiness: 2 },
      moneyDelta: -GIFT_COST,
      relationshipOps: [{ kind: 'closeness', id: person.id, delta: rng.int(5, 12) }],
    }),
  },
];

export function findInteraction(id: string): Interaction | undefined {
  return INTERACTIONS.find((interaction) => interaction.id === id);
}
