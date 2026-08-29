/**
 * School, and the decision at the end of it.
 *
 * Education is a single ordered stage on the character, and these events are
 * the only thing that moves it. Keeping the progression in content rather than
 * in the engine means the whole ladder — when school starts, what a degree
 * costs, who can go — is readable in one file and changeable without touching
 * the simulation.
 */

import type { GameEvent } from '../../engine/types';

/** What three years of university costs the character, spread over the years. */
const TUITION_PER_YEAR = 9000;

export const EDUCATION_EVENTS: readonly GameEvent[] = [
  {
    id: 'first-day-of-school',
    weight: 90,
    minAge: 5,
    maxAge: 6,
    once: true,
    condition: (state) => state.character.education === 'none',
    text: () => 'You started school, in a jumper you had not grown into.',
    outcome: () => ({
      text: '',
      tone: 'neutral',
      milestone: true,
      education: 'primary',
      statDeltas: { smarts: 2 },
    }),
  },
  {
    id: 'starting-secondary',
    weight: 90,
    minAge: 11,
    maxAge: 12,
    once: true,
    condition: (state) => state.character.education === 'primary',
    text: () => 'You moved up to secondary school, where nobody knew you yet.',
    outcome: (_state, rng) =>
      rng.chance(0.6)
        ? {
            text: 'You found your feet inside a term.',
            tone: 'positive',
            milestone: true,
            education: 'secondary',
            statDeltas: { happiness: 3, smarts: 2 },
          }
        : {
            text: 'It took most of the first year to stop feeling like a visitor.',
            tone: 'negative',
            milestone: true,
            education: 'secondary',
            statDeltas: { happiness: -4, smarts: 1 },
          },
  },
  {
    id: 'revision-week',
    weight: 26,
    minAge: 15,
    maxAge: 18,
    text: () => 'The exams are three weeks out and the revision timetable is still blank.',
    choices: [
      {
        label: 'Work through it properly',
        effect: () => ({
          text: 'You did the hours, and the papers held no surprises.',
          tone: 'positive',
          statDeltas: { smarts: 5, happiness: -2, health: -1 },
        }),
      },
      {
        label: 'Do what you can and go out',
        effect: () => ({
          text: 'You revised in the gaps and enjoyed the rest of the month.',
          tone: 'neutral',
          statDeltas: { smarts: 1, happiness: 4 },
        }),
      },
    ],
  },
  {
    id: 'university-decision',
    weight: 95,
    minAge: 18,
    maxAge: 20,
    once: true,
    condition: (state) => state.character.education === 'highSchool',
    text: () =>
      'A university place is on the table. Three years, and the fees will not pay themselves.',
    choices: [
      {
        label: 'Go, and take the debt',
        available: (state) => state.character.stats.smarts >= 45,
        effect: () => ({
          text: 'You packed a suitcase and went, and the loan started that autumn.',
          tone: 'positive',
          milestone: true,
          education: 'university',
          moneyDelta: -TUITION_PER_YEAR,
          statDeltas: { smarts: 6, happiness: 4 },
        }),
      },
      {
        label: 'Start working instead',
        effect: () => ({
          text: 'You decided against it, and started looking for work in the spring.',
          tone: 'neutral',
          milestone: true,
          statDeltas: { happiness: 1 },
        }),
      },
    ],
  },
  {
    id: 'second-year-fees',
    weight: 80,
    minAge: 19,
    maxAge: 22,
    condition: (state) => state.character.education === 'university',
    text: () => 'Another year of fees came due.',
    outcome: () => ({
      text: '',
      tone: 'neutral',
      moneyDelta: -TUITION_PER_YEAR,
      statDeltas: { smarts: 3 },
    }),
  },
  {
    id: 'dropping-out',
    weight: 22,
    minAge: 19,
    maxAge: 22,
    once: true,
    condition: (state) =>
      state.character.education === 'university' && state.character.stats.happiness < 35,
    text: () => 'You have not been to a lecture in six weeks.',
    choices: [
      {
        label: 'See the year out',
        effect: () => ({
          text: 'You dragged yourself back in and finished the year, barely.',
          tone: 'neutral',
          statDeltas: { happiness: 3, smarts: 1 },
        }),
      },
      {
        label: 'Leave the course',
        effect: () => ({
          text: 'You packed up in March and went home, and the relief was immediate.',
          tone: 'neutral',
          milestone: true,
          education: 'droppedOut',
          statDeltas: { happiness: 8, smarts: -2 },
        }),
      },
    ],
  },
  {
    id: 'graduation',
    weight: 95,
    minAge: 21,
    maxAge: 24,
    once: true,
    condition: (state) => state.character.education === 'university',
    text: () => 'You graduated, in a gown that did not fit, on a day that would not stop raining.',
    outcome: () => ({
      text: '',
      tone: 'positive',
      milestone: true,
      education: 'graduated',
      statDeltas: { happiness: 10, smarts: 4 },
    }),
  },
  {
    id: 'evening-degree',
    weight: 12,
    minAge: 30,
    maxAge: 55,
    once: true,
    condition: (state) =>
      state.character.education !== 'graduated' && state.character.stats.smarts >= 60,
    text: () => 'A part-time degree, four evenings a week for four years. You could still do it.',
    choices: [
      {
        label: 'Enrol',
        available: (state) => state.character.money >= 12000,
        effect: () => ({
          text: 'It took four years of tired evenings, and at the end of them you had a degree.',
          tone: 'positive',
          milestone: true,
          education: 'graduated',
          moneyDelta: -12000,
          statDeltas: { smarts: 10, happiness: 5, health: -3 },
        }),
      },
      {
        label: 'Let it go',
        effect: () => ({
          text: 'You looked at the timetable, then at your week, and closed the tab.',
          tone: 'neutral',
        }),
      },
    ],
  },
];
