/**
 * The people who arrive, change, and leave.
 *
 * Events that add a relationship supply a name from the small pool below rather
 * than reaching for the engine's name generator. Content owning its own names
 * keeps the dependency pointing one way: content may read engine types, and
 * never the other way round.
 */

import type { GameEvent, GameState, Relationship } from '../../engine/types';

const FRIEND_NAMES: readonly string[] = [
  'Priya Raman', 'Tomas Lund', 'Nadia Haddad', 'Owen Brady', 'Mei Sato',
  'Callum Reid', 'Ines Duarte', 'Jonah Weiss', 'Layla Mansour', 'Ruth Okonjo',
  'Sam Petrov', 'Georgia Hall', 'Ben Achterberg', 'Aisha Kane', 'Dev Chandra',
  'Marta Silva', 'Niall Doherty', 'Yara Fahim', 'Ellis Wren', 'Kofi Mensah',
];

/** Given names, for a sibling who takes the family surname. */
const FIRST_NAMES: readonly string[] = [
  'Robin', 'Esme', 'Toby', 'Nell', 'Arlo', 'Sadie', 'Frank', 'Cleo', 'Otis', 'Maeve',
];

/** Living friends, for events about a friendship rather than about family. */
function friends(state: GameState): readonly Relationship[] {
  return state.character.relationships.filter(
    (person) => person.type === 'friend' && person.alive,
  );
}

/**
 * The family surname, for somebody being born into it.
 *
 * Names in this game are generated as "First Last", so the last word is the
 * surname. That assumption holds for the pool the game ships and would not hold
 * for names people type — which is why nothing outside this file relies on it.
 */
function surname(state: GameState): string {
  const parts = state.character.name.split(' ');
  return parts.length > 1 ? (parts.at(-1) ?? '') : '';
}

/** Living parents. */
function parents(state: GameState): readonly Relationship[] {
  return state.character.relationships.filter(
    (person) => (person.type === 'mother' || person.type === 'father') && person.alive,
  );
}

export const PEOPLE_EVENTS: readonly GameEvent[] = [
  {
    id: 'nursery-friend',
    weight: 34,
    minAge: 3,
    maxAge: 6,
    once: true,
    text: () => 'Somebody at nursery decided you were their friend, and that was that.',
    outcome: (state, rng) => ({
      text: '',
      tone: 'positive',
      milestone: true,
      statDeltas: { happiness: 4 },
      relationshipOps: [
        {
          kind: 'add',
          relationship: {
            name: rng.pick(FRIEND_NAMES),
            type: 'friend',
            gender: rng.chance(0.5) ? 'male' : 'female',
            age: state.character.age + rng.int(-1, 1),
            closeness: rng.int(45, 70),
          },
        },
      ],
    }),
  },
  {
    id: 'best-friend',
    weight: 30,
    minAge: 8,
    maxAge: 15,
    once: true,
    text: () => 'You found the friend you would still be phoning in twenty years.',
    outcome: (state, rng) => ({
      text: '',
      tone: 'positive',
      milestone: true,
      statDeltas: { happiness: 7 },
      relationshipOps: [
        {
          kind: 'add',
          relationship: {
            name: rng.pick(FRIEND_NAMES),
            type: 'friend',
            gender: rng.chance(0.5) ? 'male' : 'female',
            age: state.character.age,
            closeness: rng.int(70, 90),
          },
        },
      ],
    }),
  },
  {
    id: 'new-sibling',
    weight: 20,
    minAge: 2,
    maxAge: 9,
    once: true,
    condition: (state) => parents(state).length === 2,
    text: () => 'Your parents came home with a baby, and the house was never quiet again.',
    outcome: (state, rng) => ({
      text: '',
      tone: 'neutral',
      milestone: true,
      statDeltas: { happiness: rng.int(-3, 5) },
      relationshipOps: [
        {
          kind: 'add',
          relationship: {
            name: `${rng.pick(FIRST_NAMES)} ${surname(state)}`.trim(),
            type: 'sibling',
            gender: rng.chance(0.5) ? 'male' : 'female',
            age: 0,
            closeness: rng.int(40, 70),
          },
        },
      ],
    }),
  },
  {
    id: 'colleague-becomes-friend',
    weight: 22,
    minAge: 20,
    maxAge: 62,
    condition: (state) => state.character.job !== null && friends(state).length < 5,
    text: () => 'Somebody at work turned out to be somebody you would see outside it.',
    outcome: (state, rng) => ({
      text: '',
      tone: 'positive',
      statDeltas: { happiness: 4 },
      relationshipOps: [
        {
          kind: 'add',
          relationship: {
            name: rng.pick(FRIEND_NAMES),
            type: 'friend',
            gender: rng.chance(0.5) ? 'male' : 'female',
            age: state.character.age + rng.int(-8, 8),
            closeness: rng.int(40, 65),
          },
        },
      ],
    }),
  },
  {
    id: 'friend-moves-away',
    weight: 20,
    minAge: 18,
    condition: (state) => friends(state).length > 0,
    text: () => 'One of your friends took a job four hundred miles away.',
    outcome: (state, rng) => {
      const friend = rng.pick(friends(state));
      return {
        text: `You helped ${friend.name} load the van, and then they were gone.`,
        tone: 'negative',
        statDeltas: { happiness: -5 },
        relationshipOps: [{ kind: 'closeness', id: friend.id, delta: -rng.int(8, 20) }],
      };
    },
  },
  {
    id: 'friend-reunion',
    weight: 18,
    minAge: 25,
    condition: (state) => friends(state).some((friend) => friend.closeness < 55),
    text: () => 'A friend you had lost touch with suggested a weekend.',
    choices: [
      {
        label: 'Go',
        effect: (state, rng) => {
          const friend = rng.pick(friends(state));
          return {
            text: `Two days with ${friend.name}, and it was as though nothing had lapsed.`,
            tone: 'positive',
            statDeltas: { happiness: 6 },
            relationshipOps: [{ kind: 'closeness', id: friend.id, delta: rng.int(10, 20) }],
          };
        },
      },
      {
        label: 'Say you are busy',
        effect: (state, rng) => {
          const friend = rng.pick(friends(state));
          return {
            text: `You told ${friend.name} another time, and there was not one.`,
            tone: 'negative',
            statDeltas: { happiness: -3 },
            relationshipOps: [{ kind: 'closeness', id: friend.id, delta: -rng.int(6, 14) }],
          };
        },
      },
    ],
  },
  {
    id: 'parent-falls-ill',
    weight: 20,
    minAge: 28,
    once: true,
    condition: (state) => parents(state).some((parent) => parent.age >= 62),
    text: () => 'One of your parents went into hospital, and the phone call came at night.',
    choices: [
      {
        label: 'Take unpaid leave and go',
        effect: (state, rng) => {
          const parent = rng.pick(parents(state));
          return {
            text: `You sat with ${parent.name} for three weeks, and lost the wages.`,
            tone: 'positive',
            milestone: true,
            moneyDelta: -3200,
            statDeltas: { happiness: -3, health: -2 },
            relationshipOps: [{ kind: 'closeness', id: parent.id, delta: rng.int(12, 22) }],
          };
        },
      },
      {
        label: 'Phone every evening',
        effect: (state, rng) => {
          const parent = rng.pick(parents(state));
          return {
            text: `You called ${parent.name} every evening, and it was not the same as being there.`,
            tone: 'neutral',
            milestone: true,
            statDeltas: { happiness: -5 },
            relationshipOps: [{ kind: 'closeness', id: parent.id, delta: -rng.int(0, 6) }],
          };
        },
      },
    ],
  },
  {
    id: 'parent-needs-care',
    weight: 16,
    minAge: 40,
    maxAge: 70,
    once: true,
    condition: (state) => parents(state).some((parent) => parent.age >= 75),
    text: () => 'Your parent cannot manage the stairs any more, and something has to be decided.',
    choices: [
      {
        label: 'Move them in with you',
        effect: (state, rng) => {
          const parent = rng.pick(parents(state));
          return {
            text: `${parent.name} took the back room, and the house was fuller and harder.`,
            tone: 'neutral',
            milestone: true,
            statDeltas: { happiness: -2, health: -3 },
            relationshipOps: [{ kind: 'closeness', id: parent.id, delta: rng.int(10, 18) }],
          };
        },
      },
      {
        label: 'Pay for a care home',
        available: (state) => state.character.money >= 20000,
        effect: (state, rng) => {
          const parent = rng.pick(parents(state));
          return {
            text: `You found somewhere good for ${parent.name}, and it cost what good places cost.`,
            tone: 'neutral',
            milestone: true,
            moneyDelta: -20000,
            statDeltas: { happiness: -4 },
            relationshipOps: [{ kind: 'closeness', id: parent.id, delta: -rng.int(0, 8) }],
          };
        },
      },
    ],
  },
  {
    id: 'inheritance',
    weight: 30,
    minAge: 30,
    once: true,
    condition: (state) =>
      state.character.relationships.some(
        (person) => (person.type === 'mother' || person.type === 'father') && !person.alive,
      ),
    text: () => 'The estate was settled, and a solicitor wrote to you about it.',
    outcome: (_state, rng) => {
      const amount = rng.int(4000, 60000);
      return {
        text: `It came to ${amount.toLocaleString()}, and you would have preferred them.`,
        tone: 'neutral',
        milestone: true,
        moneyDelta: amount,
        statDeltas: { happiness: -2 },
      };
    },
  },
  {
    id: 'old-friend-dies',
    weight: 18,
    minAge: 62,
    condition: (state) => friends(state).some((friend) => friend.age >= 65),
    text: () => 'You heard from somebody else that a friend had died.',
    outcome: (state, rng) => {
      const friend = rng.pick(friends(state).filter((person) => person.age >= 65));
      return {
        text: `${friend.name} was gone, and nobody had thought to call you.`,
        tone: 'negative',
        milestone: true,
        statDeltas: { happiness: -10, health: -1 },
        relationshipOps: [{ kind: 'kill', id: friend.id }],
      };
    },
  },
  {
    id: 'family-argument',
    weight: 18,
    minAge: 13,
    maxAge: 60,
    condition: (state) => parents(state).length > 0,
    text: () => 'Something small at dinner turned into something that was not small.',
    outcome: (state, rng) => {
      const parent = rng.pick(parents(state));
      return {
        text: `You and ${parent.name} did not speak properly for a fortnight.`,
        tone: 'negative',
        statDeltas: { happiness: -4 },
        relationshipOps: [{ kind: 'closeness', id: parent.id, delta: -rng.int(4, 12) }],
      };
    },
  },
  {
    id: 'wedding-invitation',
    weight: 20,
    minAge: 22,
    maxAge: 55,
    condition: (state) => friends(state).length > 0,
    text: () => 'A friend is getting married, and the invitation has a plus one on it.',
    choices: [
      {
        label: 'Go, and stay for the whole thing',
        available: (state) => state.character.money >= 400,
        effect: (state, rng) => {
          const friend = rng.pick(friends(state));
          return {
            text: `You danced badly at ${friend.name}'s wedding and got home at three.`,
            tone: 'positive',
            moneyDelta: -400,
            statDeltas: { happiness: 7, health: -1 },
            relationshipOps: [{ kind: 'closeness', id: friend.id, delta: rng.int(5, 12) }],
          };
        },
      },
      {
        label: 'Send a card',
        effect: (state, rng) => {
          const friend = rng.pick(friends(state));
          return {
            text: `You sent ${friend.name} a card and meant every word of it.`,
            tone: 'neutral',
            statDeltas: { happiness: -1 },
            relationshipOps: [{ kind: 'closeness', id: friend.id, delta: -rng.int(2, 6) }],
          };
        },
      },
    ],
  },
];
