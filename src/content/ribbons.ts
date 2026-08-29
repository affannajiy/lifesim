/**
 * Ribbons: what a life is remembered for.
 *
 * Data, like events. The engine evaluates `earned` against a `LifeSummary`,
 * sorts by `priority`, and shows the top three. It never names one.
 *
 * Two rules for writing them:
 *
 * 1. **Say something specific.** "Wealthy" earned at any positive balance means
 *    nothing. A ribbon should be a claim the player can be surprised by.
 * 2. **Do not only reward winning.** A life that went badly should still be
 *    described, and described without contempt.
 *
 * `ordinary-life` sits at the bottom with a rule that always matches, so no
 * life ends with nothing said about it.
 */

import type { RibbonDefinition } from '../engine/types';

export const RIBBONS: readonly RibbonDefinition[] = [
  {
    id: 'centenarian',
    title: 'Centenarian',
    description: 'You reached a hundred, and saw a century turn over from the inside.',
    priority: 100,
    earned: (life) => life.ageAtDeath >= 100,
  },
  {
    id: 'long-life',
    title: 'A long life',
    description: 'You outlasted almost everyone you started with.',
    priority: 70,
    earned: (life) => life.ageAtDeath >= 88 && life.ageAtDeath < 100,
  },
  {
    id: 'cut-short',
    title: 'Cut short',
    description: 'It ended long before it should have.',
    priority: 85,
    earned: (life) => life.ageAtDeath < 35,
  },
  {
    id: 'wealthy',
    title: 'Wealthy',
    description: 'You built up more than most people see in a lifetime.',
    priority: 75,
    earned: (life) => life.peakMoney >= 500000,
  },
  {
    id: 'comfortable',
    title: 'Comfortable',
    description: 'Never rich, never worried about the gas bill either.',
    priority: 40,
    earned: (life) => life.peakMoney >= 120000 && life.peakMoney < 500000,
  },
  {
    id: 'in-the-red',
    title: 'In the red',
    description: 'For years of it, the sums simply did not work.',
    priority: 65,
    earned: (life) => life.yearsInDebt >= 8,
  },
  {
    id: 'scholar',
    title: 'Scholar',
    description: 'You kept learning things long after anybody was making you.',
    priority: 60,
    earned: (life) => life.finalStats.smarts >= 85 || life.education === 'graduated',
  },
  {
    id: 'loved',
    title: 'Loved',
    description: 'Someone knew you completely, and stayed anyway.',
    priority: 80,
    earned: (life) => (life.closest?.closeness ?? 0) >= 85,
  },
  {
    id: 'loner',
    title: 'Kept to yourself',
    description: 'You were never close to anybody, and it is not clear you minded.',
    priority: 55,
    earned: (life) => (life.closest?.closeness ?? 0) < 30,
  },
  {
    id: 'grafter',
    title: 'Grafter',
    description: 'Forty years of work, and you were never the one who called in sick.',
    priority: 50,
    earned: (life) => life.yearsWorked >= 40,
  },
  {
    id: 'never-worked',
    title: 'Never punched a clock',
    description: 'Whatever you did with those years, it was not a job.',
    priority: 45,
    earned: (life) => life.yearsWorked === 0 && life.ageAtDeath >= 30,
  },
  {
    id: 'iron-constitution',
    title: 'Iron constitution',
    description: 'Your body held up when it had every reason not to.',
    priority: 45,
    earned: (life) => life.finalStats.health >= 60 && life.ageAtDeath >= 80,
  },
  {
    id: 'contented',
    title: 'Contented',
    description: 'You ended it in a good mood, which is rarer than it sounds.',
    priority: 35,
    earned: (life) => life.finalStats.happiness >= 75,
  },
  {
    id: 'hard-going',
    title: 'Hard going',
    description: 'Not much of it was easy, and you did it anyway.',
    priority: 35,
    earned: (life) => life.finalStats.happiness <= 25,
  },
  {
    id: 'outlived-them',
    title: 'You buried them all',
    description: 'Everyone you started out with went before you did.',
    priority: 30,
    earned: (life) => life.peopleKnown > 0 && life.peopleLost === life.peopleKnown,
  },
  {
    id: 'ordinary-life',
    title: 'An ordinary life',
    description: 'Nothing that would make the papers. Most of them are like that.',
    priority: 0,
    earned: () => true,
  },
];
