/**
 * Adulthood, roughly ages 20 to 64.
 *
 * The longest stretch of a life and the emptiest if the content is thin, so
 * these lean on ordinary texture: habits, health, and people drifting. Work and
 * money live next door in `work.ts`; these are the years themselves.
 */

import type { GameEvent } from '../../engine/types';

export const ADULT_EVENTS: readonly GameEvent[] = [
  {
    id: 'bad-flu',
    weight: 26,
    minAge: 20,
    text: () => 'You caught something that put you flat for a week.',
    outcome: (state, rng) =>
      rng.chance(0.25 + (100 - state.character.stats.health) / 250)
        ? {
            text: 'It turned into a chest infection and took a month to shift.',
            tone: 'negative',
            statDeltas: { health: -6, happiness: -3 },
          }
        : {
            text: '',
            tone: 'negative',
            statDeltas: { health: -2, happiness: -1 },
          },
  },
  {
    id: 'running-habit',
    weight: 22,
    minAge: 20,
    maxAge: 60,
    once: true,
    text: () => 'A colleague has been talking about a ten-kilometre race in the spring.',
    choices: [
      {
        label: 'Start training',
        effect: (_state, rng) =>
          rng.chance(0.65)
            ? {
                text: 'You ran it slowly and finished, and kept running long after the race.',
                tone: 'positive',
                statDeltas: { health: 8, happiness: 4, looks: 2 },
              }
            : {
                text: 'You pulled something in week three and the trainers went back in the cupboard.',
                tone: 'negative',
                statDeltas: { health: -2, happiness: -3 },
              },
      },
      {
        label: 'Wish them luck',
        effect: () => ({
          text: 'You wished them luck and thought no more about it.',
          tone: 'neutral',
        }),
      },
    ],
  },
  {
    id: 'friendship-drifts',
    weight: 20,
    minAge: 24,
    text: () => 'You realised you had not spoken to one of your closest friends in two years.',
    choices: [
      {
        label: 'Call them',
        effect: (_state, rng) =>
          rng.chance(0.7)
            ? {
                text: 'It was awkward for four minutes and then it was not.',
                tone: 'positive',
                statDeltas: { happiness: 6 },
              }
            : {
                text: 'They were polite, and neither of you suggested a date.',
                tone: 'negative',
                statDeltas: { happiness: -3 },
              },
      },
      {
        label: 'Leave it',
        effect: () => ({
          text: 'You left it, and the gap quietly became permanent.',
          tone: 'negative',
          statDeltas: { happiness: -2 },
        }),
      },
    ],
  },
  {
    id: 'evening-class',
    weight: 16,
    minAge: 22,
    maxAge: 60,
    text: () => 'The local college is running evening classes again this year.',
    choices: [
      {
        label: 'Sign up for one',
        effect: () => ({
          text: 'You went most weeks, and came out of it knowing something you had not known before.',
          tone: 'positive',
          statDeltas: { smarts: 5, happiness: 2 },
        }),
      },
      {
        label: 'Not this year',
        effect: () => ({
          text: 'You told yourself next year, in the way people do.',
          tone: 'neutral',
        }),
      },
    ],
  },
  {
    id: 'sleep-slipping',
    weight: 18,
    minAge: 25,
    condition: (state) => state.character.stats.health < 65,
    text: () => 'You have not slept properly in months.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      statDeltas: { health: -3, happiness: -3, smarts: -1 },
    }),
  },
  {
    id: 'moving-city',
    weight: 16,
    minAge: 22,
    maxAge: 45,
    once: true,
    text: () => 'There is a reason to move two hundred miles, and no reason to stay.',
    choices: [
      {
        label: 'Go',
        effect: (_state, rng) =>
          rng.chance(0.6)
            ? {
                text: 'It was the making of you, though it took eighteen months to feel that way.',
                tone: 'positive',
                milestone: true,
                moneyDelta: -2500,
                statDeltas: { happiness: 9, smarts: 3 },
              }
            : {
                text: 'It did not work out, and you were back inside two years, poorer.',
                tone: 'negative',
                milestone: true,
                moneyDelta: -5000,
                statDeltas: { happiness: -7 },
              },
      },
      {
        label: 'Stay',
        effect: () => ({
          text: 'You stayed where you knew the streets.',
          tone: 'neutral',
          statDeltas: { happiness: 1 },
        }),
      },
    ],
  },
  {
    id: 'back-goes',
    weight: 22,
    minAge: 32,
    maxAge: 70,
    text: () => 'Your back went while you were doing nothing more strenuous than a shoelace.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { health: -4, happiness: -3 } }),
  },
  {
    id: 'health-scare',
    weight: 16,
    minAge: 38,
    maxAge: 68,
    text: () => 'A test came back with something on it that needed a second look.',
    outcome: (_state, rng) =>
      rng.chance(0.7)
        ? {
            text: 'It was nothing, and you spent three weeks not sleeping to find that out.',
            tone: 'neutral',
            statDeltas: { happiness: -5, health: -1 },
          }
        : {
            text: 'It was something, caught early, and treatable.',
            tone: 'negative',
            milestone: true,
            statDeltas: { happiness: -10, health: -12 },
          },
  },
  {
    id: 'new-hobby',
    weight: 20,
    minAge: 24,
    maxAge: 70,
    text: () => 'You picked something up that had nothing to do with work.',
    outcome: (_state, rng) =>
      rng.chance(0.7)
        ? {
            text: 'You were bad at it and did it anyway, weekly, for years.',
            tone: 'positive',
            statDeltas: { happiness: 6, smarts: 2 },
          }
        : {
            text: 'The equipment is still in a cupboard somewhere.',
            tone: 'neutral',
            moneyDelta: -400,
            statDeltas: { happiness: -1 },
          },
  },
  {
    id: 'drinking-more',
    weight: 18,
    minAge: 25,
    maxAge: 60,
    condition: (state) => state.character.stats.happiness < 45,
    text: () => 'The two glasses on a weeknight became three, then most nights.',
    choices: [
      {
        label: 'Rein it in',
        effect: () => ({
          text: 'You cut it back to weekends, and slept properly again.',
          tone: 'positive',
          statDeltas: { health: 4, happiness: 2 },
        }),
      },
      {
        label: 'Tell yourself it is fine',
        effect: () => ({
          text: 'You told yourself it was fine, which is what people tell themselves.',
          tone: 'negative',
          statDeltas: { health: -7, happiness: -2 },
        }),
      },
    ],
  },
  {
    id: 'volunteering-adult',
    weight: 14,
    minAge: 25,
    maxAge: 70,
    once: true,
    text: () => 'The food bank needs somebody every Thursday, indefinitely.',
    choices: [
      {
        label: 'Commit to Thursdays',
        effect: () => ({
          text: 'You did Thursdays for years, and it put your own week in proportion.',
          tone: 'positive',
          statDeltas: { happiness: 7 },
        }),
      },
      {
        label: 'Set up a standing order instead',
        available: (state) => state.character.money >= 500,
        effect: () => ({
          text: 'You gave money instead, and thought about it less than you meant to.',
          tone: 'neutral',
          moneyDelta: -500,
          statDeltas: { happiness: 2 },
        }),
      },
    ],
  },
  {
    id: 'long-walk-habit',
    weight: 18,
    minAge: 30,
    maxAge: 75,
    text: () => 'You started walking in the evenings, for no particular reason.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { health: 3, happiness: 3 } }),
  },
  {
    id: 'winter-of-nothing',
    weight: 18,
    minAge: 25,
    maxAge: 65,
    text: () => 'Between November and March you did very little and saw almost nobody.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { happiness: -6, health: -2 } }),
  },
  {
    id: 'dentist-avoided',
    weight: 16,
    minAge: 22,
    maxAge: 70,
    text: () =>
      'You have not seen a dentist in a number of years you would rather not say aloud.',
    choices: [
      {
        label: 'Book the appointment',
        available: (state) => state.character.money >= 900,
        effect: () => ({
          text: 'It cost nine hundred and took two visits, and then it was done.',
          tone: 'positive',
          moneyDelta: -900,
          statDeltas: { health: 3, looks: 2, happiness: -1 },
        }),
      },
      {
        label: 'Leave it another year',
        effect: () => ({
          text: 'Another year went by.',
          tone: 'negative',
          statDeltas: { health: -2, looks: -1 },
        }),
      },
    ],
  },
  {
    id: 'closer-to-sixty',
    weight: 14,
    minAge: 38,
    maxAge: 48,
    once: true,
    text: () => 'You worked out that you were closer to sixty than to twenty.',
    outcome: (_state, rng) =>
      rng.chance(0.5)
        ? {
            text: 'You took it well, and changed one or two things.',
            tone: 'positive',
            statDeltas: { happiness: 3, health: 2 },
          }
        : {
            text: 'You did not take it well.',
            tone: 'negative',
            statDeltas: { happiness: -7 },
          },
  },
];
