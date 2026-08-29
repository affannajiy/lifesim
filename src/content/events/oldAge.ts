/**
 * Later life, roughly 58 onwards.
 *
 * Health is already falling on its own here, so these events mostly change the
 * slope rather than the level. The tone stays matter-of-fact: old age is not a
 * punishment line, and a good year at eighty is still a good year.
 */

import type { GameEvent } from '../../engine/types';

export const OLD_AGE_EVENTS: readonly GameEvent[] = [
  {
    id: 'bad-knee',
    weight: 24,
    minAge: 58,
    once: true,
    text: () => 'Your knee started announcing the weather before the forecast did.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      statDeltas: { health: -3, happiness: -2 },
    }),
  },
  {
    id: 'annual-check-up',
    weight: 30,
    minAge: 55,
    text: () => 'You went for a check-up you had been putting off.',
    outcome: (state, rng) => {
      const { health } = state.character.stats;
      if (rng.chance(Math.max(0.05, (70 - health) / 120))) {
        return {
          text: 'They found something early, and caught it because you went.',
          tone: 'neutral',
          statDeltas: { health: 3, happiness: -4 },
        };
      }
      return {
        text: 'Everything was where it should be.',
        tone: 'positive',
        statDeltas: { happiness: 3 },
      };
    },
  },
  {
    id: 'allotment',
    weight: 20,
    minAge: 60,
    once: true,
    text: () => 'A plot came up on the allotments behind the church.',
    choices: [
      {
        label: 'Take it on',
        effect: () => ({
          text: 'You grew more courgettes than any household could eat, and gave the rest away.',
          tone: 'positive',
          statDeltas: { health: 4, happiness: 6 },
        }),
      },
      {
        label: 'Let someone else have it',
        effect: () => ({
          text: 'You let it go to a younger neighbour, and thought about it every spring.',
          tone: 'neutral',
          statDeltas: { happiness: -1 },
        }),
      },
    ],
  },
  {
    id: 'contented-late-year',
    weight: 22,
    minAge: 62,
    text: () => 'Nothing much happened, and you found you did not mind.',
    outcome: () => ({
      text: '',
      tone: 'neutral',
      statDeltas: { happiness: 2 },
    }),
  },
  {
    id: 'bad-fall',
    weight: 14,
    minAge: 70,
    condition: (state) => state.character.stats.health < 55,
    text: () => 'You went down hard on the stairs.',
    outcome: (_state, rng) =>
      rng.chance(0.7)
        ? {
            text: 'Nothing was broken, but you held the rail after that.',
            tone: 'negative',
            statDeltas: { health: -5, happiness: -3 },
          }
        : {
            text: 'Your hip was broken, and the recovery took most of the year.',
            tone: 'negative',
            milestone: true,
            statDeltas: { health: -14, happiness: -8 },
          },
  },
  {
    id: 'retirement-adjustment',
    weight: 40,
    minAge: 65,
    maxAge: 71,
    once: true,
    condition: (state) => state.character.job === null,
    text: () => 'The first year without a job to go to was longer than you expected.',
    outcome: (_state, rng) =>
      rng.chance(0.55)
        ? {
            text: 'By the spring you had filled it, and wondered how you had ever had time to work.',
            tone: 'positive',
            statDeltas: { happiness: 7 },
          }
        : {
            text: 'You missed it more than you were prepared to admit.',
            tone: 'negative',
            statDeltas: { happiness: -7 },
          },
  },
  {
    id: 'walking-group',
    weight: 22,
    minAge: 63,
    maxAge: 85,
    once: true,
    text: () =>
      'There is a walking group that goes out on Tuesday mornings, whatever the weather.',
    choices: [
      {
        label: 'Join them',
        effect: () => ({
          text: 'You went most Tuesdays for years, and it kept both your knees and your week going.',
          tone: 'positive',
          statDeltas: { health: 6, happiness: 6 },
        }),
      },
      {
        label: 'Decide it is not for you',
        effect: () => ({
          text: 'You decided it was not your sort of thing.',
          tone: 'neutral',
        }),
      },
    ],
  },
  {
    id: 'hearing-going',
    weight: 20,
    minAge: 66,
    once: true,
    text: () => 'You started asking people to repeat themselves, and then stopped asking.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { happiness: -4 } }),
  },
  {
    id: 'hospital-stay',
    weight: 18,
    minAge: 70,
    text: () => 'You spent eleven days on a ward, and learned every ceiling tile on it.',
    outcome: (_state, rng) =>
      rng.chance(0.65)
        ? {
            text: 'You came out on your own feet.',
            tone: 'negative',
            statDeltas: { health: -6, happiness: -4 },
          }
        : {
            text: 'You came out slower than you went in, and stayed that way.',
            tone: 'negative',
            milestone: true,
            statDeltas: { health: -14, happiness: -6 },
          },
  },
  {
    id: 'writing-it-down',
    weight: 16,
    minAge: 70,
    once: true,
    text: () => 'Somebody suggested you write down what you remember, before nobody can ask.',
    choices: [
      {
        label: 'Fill the notebooks',
        effect: () => ({
          text: 'You filled four notebooks, and found you had lived a great deal more than you thought.',
          tone: 'positive',
          milestone: true,
          statDeltas: { happiness: 9, smarts: 2 },
        }),
      },
      {
        label: 'Leave it unsaid',
        effect: () => ({
          text: 'You left it, and most of it went with you.',
          tone: 'neutral',
          statDeltas: { happiness: -2 },
        }),
      },
    ],
  },
  {
    id: 'neighbours-check-in',
    weight: 20,
    minAge: 74,
    text: () => 'The people next door started finding reasons to knock.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { happiness: 5 } }),
  },
  {
    id: 'stopped-driving',
    weight: 18,
    minAge: 76,
    once: true,
    text: () => 'You gave up the car before anybody had to ask you to.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      milestone: true,
      statDeltas: { happiness: -6 },
    }),
  },
  {
    id: 'last-of-the-group',
    weight: 20,
    minAge: 84,
    once: true,
    text: () => 'You worked out that there was nobody left who had known you at twenty.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      milestone: true,
      statDeltas: { happiness: -9 },
    }),
  },
  {
    id: 'good-late-year',
    weight: 20,
    minAge: 68,
    text: () => 'It was a good year, and you knew it at the time, which is the rare part.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { happiness: 6, health: 1 } }),
  },
];
