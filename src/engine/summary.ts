/**
 * Reading a finished life back.
 *
 * Two jobs, deliberately separate. `summarizeLife` turns a `GameState` into the
 * handful of facts a person actually wants at the end. `awardRibbons` runs the
 * content's rules over those facts. Neither knows the name of a single ribbon.
 */

import type { GameState, LifeSummary, RibbonDefinition, Relationship } from './types';

/** How many ribbons a summary screen shows. More than this and none of them land. */
export const MAX_RIBBONS = 3;

function closestPerson(people: readonly Relationship[]): Relationship | null {
  let best: Relationship | null = null;
  for (const person of people) {
    if (best === null || person.closeness > best.closeness) best = person;
  }
  return best;
}

/**
 * Condense a life.
 *
 * Works on a life that has ended; calling it on a living one is not an error,
 * it simply reports the story so far and uses the current year as the last.
 */
export function summarizeLife(state: GameState): LifeSummary {
  const { character } = state;

  return {
    name: character.name,
    birthYear: character.birthYear,
    deathYear: state.currentYear,
    ageAtDeath: character.age,
    causeOfDeath: character.causeOfDeath ?? 'a life still being lived',
    finalStats: character.stats,
    finalMoney: character.money,
    peakMoney: state.peakMoney,
    education: character.education,
    lastJob: character.job,
    yearsWorked: state.yearsWorked,
    yearsInDebt: state.yearsInDebt,
    closest: closestPerson(character.relationships),
    peopleKnown: character.relationships.length,
    peopleLost: character.relationships.filter((person) => !person.alive).length,
    milestones: state.log.filter((entry) => entry.milestone),
  };
}

/**
 * The ribbons this life earned, best first.
 *
 * Ties break on content order, so the list is stable for a given life rather
 * than depending on how the array was sorted. Content is expected to include a
 * rule that always matches, so that no life ends with nothing said about it —
 * but if it does not, an empty list is returned rather than a fabricated award.
 */
export function awardRibbons(
  summary: LifeSummary,
  ribbons: readonly RibbonDefinition[],
  limit: number = MAX_RIBBONS,
): readonly RibbonDefinition[] {
  return ribbons
    .map((ribbon, index) => ({ ribbon, index }))
    .filter(({ ribbon }) => ribbon.earned(summary))
    .sort((a, b) => b.ribbon.priority - a.ribbon.priority || a.index - b.index)
    .slice(0, Math.max(0, limit))
    .map(({ ribbon }) => ribbon);
}
