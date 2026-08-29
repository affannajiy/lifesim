/**
 * Childhood, roughly ages 0 to 12.
 *
 * Small stakes, small numbers. Nothing here should move a stat by more than a
 * few points: a scraped knee is not a life event, it is texture.
 */

import type { GameEvent } from '../../engine/types';

export const CHILDHOOD_EVENTS: readonly GameEvent[] = [
  {
    id: 'first-words',
    weight: 40,
    minAge: 1,
    maxAge: 2,
    once: true,
    text: () => 'You said your first word. Your parents disagreed about what it was.',
    outcome: () => ({
      text: '',
      tone: 'positive',
      statDeltas: { happiness: 2, smarts: 1 },
    }),
  },
  {
    id: 'scraped-knee',
    weight: 30,
    minAge: 4,
    maxAge: 11,
    text: () => 'You came off your bike on the gravel and scraped both knees.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      statDeltas: { health: -1, happiness: -2 },
    }),
  },
  {
    id: 'school-play',
    weight: 25,
    minAge: 6,
    maxAge: 11,
    text: () => 'Your class put on a play, and you were given three lines.',
    outcome: (state, rng) => {
      // Confidence in front of a room is easier when you are already happy.
      const wentWell = rng.chance(0.4 + state.character.stats.happiness / 400);
      return wentWell
        ? {
            text: 'You remembered every one of them, and your family clapped too loudly.',
            tone: 'positive',
            statDeltas: { happiness: 4, looks: 1 },
          }
        : {
            text: 'You froze on the second line and someone in the audience laughed.',
            tone: 'negative',
            statDeltas: { happiness: -4 },
          };
    },
  },
  {
    id: 'library-card',
    weight: 22,
    minAge: 6,
    maxAge: 12,
    once: true,
    text: () => 'The school library is signing children up for their own cards.',
    choices: [
      {
        label: 'Sign up and take out the limit',
        effect: () => ({
          text: 'You carried six books home and finished four of them.',
          tone: 'positive',
          statDeltas: { smarts: 4, happiness: 1 },
        }),
      },
      {
        label: 'Spend the afternoon outside instead',
        effect: () => ({
          text: 'You spent the afternoon outside, and came home filthy and pleased.',
          tone: 'positive',
          statDeltas: { happiness: 3, health: 1 },
        }),
      },
    ],
  },
  {
    id: 'reading-difficulty',
    weight: 18,
    minAge: 7,
    maxAge: 10,
    once: true,
    condition: (state) => state.character.stats.smarts < 45,
    text: () => 'Reading aloud in class has started to go badly.',
    choices: [
      {
        label: 'Ask a teacher for help',
        effect: () => ({
          text: 'A teacher gave you twenty minutes twice a week, and it slowly stopped being frightening.',
          tone: 'positive',
          statDeltas: { smarts: 5, happiness: 2 },
        }),
      },
      {
        label: 'Keep quiet and hope it passes',
        effect: () => ({
          text: 'You learned to look busy whenever the register reached your name.',
          tone: 'negative',
          statDeltas: { smarts: -2, happiness: -3 },
        }),
      },
    ],
  },
  {
    id: 'first-steps',
    weight: 45,
    minAge: 1,
    maxAge: 2,
    once: true,
    text: () => 'You walked across the front room without holding on to anything.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { health: 2, happiness: 2 } }),
  },
  {
    id: 'toddler-illness',
    weight: 22,
    minAge: 1,
    maxAge: 5,
    text: () => 'You ran a fever for four days and nobody in the house slept.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { health: -3, happiness: -2 } }),
  },
  {
    id: 'endless-questions',
    weight: 26,
    minAge: 3,
    maxAge: 6,
    text: () => 'You asked why about everything, for a solid year, without once being satisfied.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { smarts: 3, happiness: 1 } }),
  },
  {
    id: 'sports-day',
    weight: 24,
    minAge: 6,
    maxAge: 11,
    text: () => 'Sports day came around, and you were entered in the sprint.',
    outcome: (state, rng) =>
      rng.chance(0.25 + state.character.stats.health / 300)
        ? {
            text: 'You came second, and the ribbon stayed on the fridge for a year.',
            tone: 'positive',
            statDeltas: { happiness: 5, health: 1 },
          }
        : {
            text: 'You came last, in front of everyone, in the sun.',
            tone: 'negative',
            statDeltas: { happiness: -4 },
          },
  },
  {
    id: 'broken-arm',
    weight: 16,
    minAge: 5,
    maxAge: 12,
    text: () => 'You came off a wall you had been told twice not to climb.',
    outcome: () => ({
      text: 'Six weeks in a cast, signed by everyone in your class.',
      tone: 'negative',
      statDeltas: { health: -5, happiness: 1 },
    }),
  },
  {
    id: 'music-lessons',
    weight: 20,
    minAge: 7,
    maxAge: 12,
    once: true,
    text: () => 'There is a second-hand piano going, and somebody who would teach you on it.',
    choices: [
      {
        label: 'Practise every week',
        effect: () => ({
          text: 'You were never going to be a musician, but you learned to read music and keep at something.',
          tone: 'positive',
          statDeltas: { smarts: 4, happiness: 3 },
        }),
      },
      {
        label: 'Give it up by Christmas',
        effect: () => ({
          text: 'You gave it up by Christmas, as everybody had privately expected.',
          tone: 'neutral',
          statDeltas: { happiness: 1 },
        }),
      },
    ],
  },
  {
    id: 'moved-house',
    weight: 18,
    minAge: 4,
    maxAge: 12,
    once: true,
    text: () => 'The family moved, and you started again at a school where nobody knew you.',
    outcome: (_state, rng) =>
      rng.chance(0.5)
        ? {
            text: 'You were folded into a new group inside a month.',
            tone: 'positive',
            statDeltas: { happiness: 2, looks: 1 },
          }
        : {
            text: 'You ate lunch alone for most of the first term.',
            tone: 'negative',
            statDeltas: { happiness: -6 },
          },
  },
  {
    id: 'family-holiday',
    weight: 22,
    minAge: 4,
    maxAge: 14,
    text: () => 'There was a week away that summer, in the rain, and it was somehow perfect.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { happiness: 5, health: 1 } }),
  },
  {
    id: 'told-off-badly',
    weight: 20,
    minAge: 6,
    maxAge: 12,
    text: () => 'You were kept behind after class for something you had genuinely not done.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { happiness: -4 } }),
  },
  {
    id: 'library-summer',
    weight: 18,
    minAge: 8,
    maxAge: 13,
    text: () => 'You read your way through an entire summer, mostly lying on the floor.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { smarts: 4, health: -1 } }),
  },
];
