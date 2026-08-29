/**
 * Work, and money.
 *
 * These are the events with a `moneyDelta` large enough to matter. They all
 * read the balance before they spend it — an option the character cannot afford
 * is hidden by `available` rather than offered and then refused, because an
 * option that punishes you for taking it is not a choice, it is a trap.
 */

import type { GameEvent, JobDefinition } from '../../engine/types';
import { JOBS } from '../jobs';

/**
 * The job somebody takes when they are not choosing a career.
 *
 * Looked up rather than restated, so the salary has one home. If the id ever
 * disappears from the ladder the event below disappears with it, which is the
 * correct failure: better no event than an event paying a made-up wage.
 */
const FALLBACK_JOB: JobDefinition | undefined = JOBS.find(
  (job) => job.id === 'warehouse-operative',
);

export const WORK_EVENTS: readonly GameEvent[] = [
  {
    id: 'first-job-going',
    weight: 40,
    minAge: 18,
    maxAge: 40,
    condition: (state) =>
      FALLBACK_JOB !== undefined &&
      state.character.job === null &&
      state.character.education !== 'university',
    text: () =>
      'The distribution centre on the ring road is taking people on. No experience needed.',
    choices: [
      {
        label: 'Take it',
        effect: () => ({
          text: 'You started on the Monday, and it was work, and it paid.',
          tone: 'positive',
          milestone: true,
          statDeltas: { happiness: 2 },
          job:
            FALLBACK_JOB === undefined
              ? { kind: 'quit' }
              : {
                  kind: 'set',
                  job: {
                    definitionId: FALLBACK_JOB.id,
                    title: FALLBACK_JOB.title,
                    salary: FALLBACK_JOB.salary,
                    yearsHeld: 0,
                  },
                },
        }),
      },
      {
        label: 'Hold out for something better',
        effect: () => ({
          text: 'You held out, and the bills did not.',
          tone: 'neutral',
          statDeltas: { happiness: -1 },
        }),
      },
    ],
  },
  {
    id: 'promotion',
    weight: 26,
    minAge: 22,
    maxAge: 62,
    condition: (state) => state.character.job !== null && (state.character.job?.yearsHeld ?? 0) >= 2,
    text: () => 'Your manager asked whether you had thought about the next grade up.',
    outcome: (state, rng) => {
      const salary = state.character.job?.salary ?? 0;
      const raise = Math.round(salary * (0.06 + rng.next() * 0.08));
      return {
        text: `The rise came through: ${raise.toLocaleString()} more a year.`,
        tone: 'positive',
        milestone: true,
        job: { kind: 'raise', amount: raise },
        statDeltas: { happiness: 6 },
      };
    },
  },
  {
    id: 'passed-over',
    weight: 20,
    minAge: 24,
    maxAge: 62,
    condition: (state) => state.character.job !== null,
    text: () => 'The job you had been quietly preparing for went to somebody else.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { happiness: -7 } }),
  },
  {
    id: 'redundancy',
    weight: 16,
    minAge: 22,
    maxAge: 62,
    condition: (state) => state.character.job !== null,
    text: () => 'The company announced restructuring, and your role was in the list.',
    outcome: (state, rng) => {
      const payout = Math.round((state.character.job?.salary ?? 0) * (0.1 + rng.next() * 0.25));
      return {
        text: `You left with ${payout.toLocaleString()} and a box of your own mugs.`,
        tone: 'negative',
        milestone: true,
        job: { kind: 'quit' },
        moneyDelta: payout,
        statDeltas: { happiness: -9 },
      };
    },
  },
  {
    id: 'burnout',
    weight: 20,
    minAge: 26,
    maxAge: 60,
    condition: (state) =>
      state.character.job !== null && state.character.stats.happiness < 40,
    text: () => 'You have been running on nothing for a long time, and it is starting to show.',
    choices: [
      {
        label: 'Take a month off, unpaid',
        effect: () => ({
          text: 'You took a month, did very little in it, and came back a person again.',
          tone: 'positive',
          moneyDelta: -2500,
          statDeltas: { happiness: 12, health: 5 },
        }),
      },
      {
        label: 'Push on through it',
        effect: () => ({
          text: 'You pushed on, and the year went by in a grey blur.',
          tone: 'negative',
          statDeltas: { happiness: -6, health: -6 },
        }),
      },
    ],
  },
  {
    id: 'side-work',
    weight: 18,
    minAge: 22,
    maxAge: 60,
    text: () => 'Somebody offered you paid work at weekends, on top of everything else.',
    choices: [
      {
        label: 'Take it on',
        effect: (_state, rng) => {
          const earned = rng.int(2000, 7000);
          return {
            text: `You made ${earned.toLocaleString()} across the year, and lost every Saturday to it.`,
            tone: 'neutral',
            moneyDelta: earned,
            statDeltas: { happiness: -3, health: -2 },
          };
        },
      },
      {
        label: 'Keep your weekends',
        effect: () => ({
          text: 'You kept your weekends, and did not regret it.',
          tone: 'positive',
          statDeltas: { happiness: 2 },
        }),
      },
    ],
  },
  {
    id: 'car-trouble',
    weight: 24,
    minAge: 20,
    maxAge: 75,
    text: () => 'The car failed its test on three separate counts.',
    choices: [
      {
        label: 'Get it repaired',
        available: (state) => state.character.money >= 1400,
        effect: () => ({
          text: 'You paid the garage and it ran for another four years.',
          tone: 'neutral',
          moneyDelta: -1400,
          statDeltas: { happiness: -2 },
        }),
      },
      {
        label: 'Scrap it and manage without',
        effect: () => ({
          text: 'You scrapped it and learned the bus timetable by heart.',
          tone: 'neutral',
          moneyDelta: 150,
          statDeltas: { happiness: -4, health: 2 },
        }),
      },
    ],
  },
  {
    id: 'boiler-goes',
    weight: 22,
    minAge: 22,
    text: () => 'The boiler went in January, which is when boilers go.',
    outcome: () => ({
      text: '',
      tone: 'negative',
      moneyDelta: -2200,
      statDeltas: { happiness: -3, health: -1 },
    }),
  },
  {
    id: 'house-deposit',
    weight: 22,
    minAge: 26,
    maxAge: 55,
    once: true,
    text: () => 'There is a flat you could just about afford, if you emptied everything.',
    choices: [
      {
        label: 'Put down the deposit',
        available: (state) => state.character.money >= 45000,
        effect: () => ({
          text: 'You bought it, and the first night on the floor with a takeaway was the best of the year.',
          tone: 'positive',
          milestone: true,
          moneyDelta: -45000,
          statDeltas: { happiness: 14 },
        }),
      },
      {
        label: 'Keep renting',
        effect: () => ({
          text: 'You kept renting, and kept the money where you could see it.',
          tone: 'neutral',
          statDeltas: { happiness: -2 },
        }),
      },
    ],
  },
  {
    id: 'savings-account',
    weight: 16,
    minAge: 25,
    maxAge: 64,
    condition: (state) => state.character.money >= 20000,
    text: () => 'The money has been sitting in a current account doing nothing for years.',
    choices: [
      {
        label: 'Move it somewhere that pays',
        effect: (state, rng) => {
          const gain = Math.round(state.character.money * (0.02 + rng.next() * 0.04));
          return {
            text: `It earned ${gain.toLocaleString()} that year, quietly.`,
            tone: 'positive',
            moneyDelta: gain,
            statDeltas: { smarts: 2 },
          };
        },
      },
      {
        label: 'Leave it where it is',
        effect: () => ({
          text: 'You left it where it was, and inflation took its cut.',
          tone: 'neutral',
        }),
      },
    ],
  },
  {
    id: 'unexpected-bill',
    weight: 20,
    minAge: 20,
    text: () => 'A bill arrived that you had no memory of agreeing to.',
    outcome: (_state, rng) => {
      const amount = rng.int(300, 1600);
      return {
        text: `It came to ${amount.toLocaleString()}, and arguing would have cost more.`,
        tone: 'negative',
        moneyDelta: -amount,
        statDeltas: { happiness: -3 },
      };
    },
  },
  {
    id: 'career-change',
    weight: 12,
    minAge: 30,
    maxAge: 52,
    once: true,
    condition: (state) => state.character.job !== null && state.character.stats.happiness < 50,
    text: () => 'You could retrain. It would mean a year of no income and starting near the bottom.',
    choices: [
      {
        label: 'Do it',
        available: (state) => state.character.money >= 15000,
        effect: () => ({
          text: 'You left, retrained, and started again somewhere that suited you better.',
          tone: 'positive',
          milestone: true,
          job: { kind: 'quit' },
          moneyDelta: -15000,
          statDeltas: { happiness: 10, smarts: 5 },
        }),
      },
      {
        label: 'Stay where you are',
        effect: () => ({
          text: 'You stayed, and thought about it for years afterwards.',
          tone: 'neutral',
          statDeltas: { happiness: -3 },
        }),
      },
    ],
  },
  {
    id: 'good-year-at-work',
    weight: 18,
    minAge: 22,
    maxAge: 64,
    condition: (state) => state.character.job !== null,
    text: () => 'It was a good year at work, the kind you do not notice until it is over.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { happiness: 4 } }),
  },
];
