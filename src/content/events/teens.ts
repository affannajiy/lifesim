/**
 * Adolescence, roughly ages 13 to 19.
 *
 * The first years where a choice can plausibly cost something. Consequences
 * stay proportionate: a bad decision at sixteen is a setback, not a ruin.
 */

import type { GameEvent } from '../../engine/types';

export const TEEN_EVENTS: readonly GameEvent[] = [
  {
    id: 'growth-spurt',
    weight: 28,
    minAge: 12,
    maxAge: 16,
    once: true,
    text: () => 'You grew four inches in a year and none of your trousers survived it.',
    outcome: (_state, rng) =>
      rng.chance(0.6)
        ? {
            text: 'You grew into it quickly, and people started treating you as older than you were.',
            tone: 'positive',
            statDeltas: { looks: 4, happiness: 2 },
          }
        : {
            text: 'For most of that year you were mostly elbows.',
            tone: 'negative',
            statDeltas: { looks: -3, happiness: -2 },
          },
  },
  {
    id: 'failed-exam',
    weight: 30,
    minAge: 14,
    maxAge: 18,
    condition: (state) => state.character.stats.smarts < 70,
    text: () => 'You failed a test you had told yourself you would revise for.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      statDeltas: { happiness: -4, smarts: -1 },
    }),
  },
  {
    id: 'cigarette-offer',
    weight: 24,
    minAge: 13,
    maxAge: 18,
    once: true,
    text: () => 'Someone behind the sports hall offered you a cigarette.',
    choices: [
      {
        label: 'Try it',
        effect: (_state, rng) =>
          rng.chance(0.5)
            ? {
                text: 'You coughed for a full minute and never went back for a second.',
                tone: 'neutral',
                statDeltas: { health: -1, happiness: 1 },
              }
            : {
                text: 'It became a habit faster than you expected.',
                tone: 'negative',
                statDeltas: { health: -6, happiness: 2 },
              },
      },
      {
        label: 'Turn it down',
        effect: () => ({
          text: 'You said no, and spent the rest of lunch feeling both righteous and left out.',
          tone: 'neutral',
          statDeltas: { happiness: -1 },
        }),
      },
    ],
  },
  {
    id: 'weekend-sport',
    weight: 20,
    minAge: 13,
    maxAge: 19,
    text: () => 'A friend asked you to join their Sunday league side.',
    choices: [
      {
        label: 'Play every weekend',
        effect: () => ({
          text: 'You were never the best player on the pitch, but you were always on it.',
          tone: 'positive',
          statDeltas: { health: 5, happiness: 3, looks: 1 },
        }),
      },
      {
        label: 'Keep your weekends free',
        effect: () => ({
          text: 'You kept your Sundays, and mostly spent them indoors.',
          tone: 'neutral',
          statDeltas: { health: -2, happiness: 1 },
        }),
      },
    ],
  },
  {
    id: 'exam-results-day',
    weight: 45,
    minAge: 18,
    maxAge: 18,
    once: true,
    text: () => 'Your final school results arrived in a thin envelope.',
    outcome: (state) => {
      const { smarts } = state.character.stats;
      if (smarts >= 70) {
        return {
          text: 'They were better than you had let yourself hope for.',
          tone: 'positive',
          statDeltas: { happiness: 8, smarts: 2 },
          education: 'highSchool',
        };
      }
      if (smarts >= 40) {
        return {
          text: 'They were enough. Not remarkable, but enough.',
          tone: 'neutral',
          statDeltas: { happiness: 2 },
          education: 'highSchool',
        };
      }
      return {
        text: 'They were worse than enough, and you read them twice to be sure.',
        tone: 'negative',
        statDeltas: { happiness: -8 },
        education: 'highSchool',
      };
    },
  },
  {
    id: 'first-crush',
    weight: 26,
    minAge: 13,
    maxAge: 18,
    once: true,
    text: () => 'You spent most of a year thinking about one particular person.',
    outcome: (state, rng) =>
      rng.chance(0.3 + state.character.stats.looks / 300)
        ? {
            text: 'Something came of it, briefly, and it was worth the year.',
            tone: 'positive',
            statDeltas: { happiness: 8, looks: 1 },
          }
        : {
            text: 'Nothing came of it, and you never said anything.',
            tone: 'negative',
            statDeltas: { happiness: -5 },
          },
  },
  {
    id: 'bad-skin',
    weight: 24,
    minAge: 13,
    maxAge: 18,
    text: () => 'Your skin turned on you, and every mirror in the house became a problem.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { looks: -3, happiness: -3 } }),
  },
  {
    id: 'school-trip',
    weight: 20,
    minAge: 13,
    maxAge: 17,
    text: () => 'There was a week away with the school, and a coach with no working heating.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { happiness: 5, smarts: 1 } }),
  },
  {
    id: 'driving-test',
    weight: 30,
    minAge: 17,
    maxAge: 22,
    once: true,
    text: () => 'You booked the driving test, and the lessons have not been cheap.',
    choices: [
      {
        label: 'Sit it',
        available: (state) => state.character.money >= 600,
        effect: (_state, rng) =>
          rng.chance(0.55)
            ? {
                text: 'You passed first time, and drove home badly and joyfully.',
                tone: 'positive',
                milestone: true,
                moneyDelta: -600,
                statDeltas: { happiness: 8 },
              }
            : {
                text: 'You failed on the reverse, and paid for the privilege.',
                tone: 'negative',
                moneyDelta: -600,
                statDeltas: { happiness: -5 },
              },
      },
      {
        label: 'Put it off another year',
        effect: () => ({
          text: 'You put it off, and got used to the bus.',
          tone: 'neutral',
        }),
      },
    ],
  },
  {
    id: 'friend-group-shift',
    weight: 22,
    minAge: 13,
    maxAge: 18,
    text: () => 'The group you sat with rearranged itself over one half-term, and you were not consulted.',
    outcome: (_state, rng) =>
      rng.chance(0.45)
        ? {
            text: 'You came out of it somewhere better than you went in.',
            tone: 'positive',
            statDeltas: { happiness: 4 },
          }
        : {
            text: 'You came out of it on the edge of it.',
            tone: 'negative',
            statDeltas: { happiness: -6 },
          },
  },
  {
    id: 'first-heartbreak',
    weight: 22,
    minAge: 16,
    maxAge: 21,
    once: true,
    text: () => 'It ended, and you had genuinely not seen it coming.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      milestone: true,
      statDeltas: { happiness: -12, health: -2 },
    }),
  },
  {
    id: 'saturday-job-thought',
    weight: 24,
    minAge: 15,
    maxAge: 18,
    once: true,
    condition: (state) => state.character.job === null,
    text: () => 'Half your year group has a Saturday job and money of their own.',
    outcome: () => ({
      text: 'You started thinking seriously about finding work.',
      tone: 'neutral',
      statDeltas: { happiness: -1, smarts: 1 },
    }),
  },
  {
    id: 'late-nights',
    weight: 20,
    minAge: 15,
    maxAge: 21,
    text: () => 'You spent that year going to bed at two and getting up at seven.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { health: -4, happiness: 2 } }),
  },
  {
    id: 'volunteering-teen',
    weight: 14,
    minAge: 15,
    maxAge: 19,
    once: true,
    text: () => 'A charity shop on the high street is short of Saturday help.',
    choices: [
      {
        label: 'Put your name down',
        effect: () => ({
          text: 'You did Saturdays there for two years, and learned how to talk to strangers.',
          tone: 'positive',
          statDeltas: { happiness: 4, smarts: 2 },
        }),
      },
      {
        label: 'Leave it to somebody else',
        effect: () => ({ text: 'You left it to somebody else.', tone: 'neutral' }),
      },
    ],
  },
];
