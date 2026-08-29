/**
 * Earning, spending, and running out.
 *
 * Money moves every year but is only *narrated* when something happens to it:
 * taking a job, retiring, or failing to cover the year. Eighty log lines saying
 * "you earned a salary and paid your bills" would bury the life story under an
 * accounting ledger, and the balance is on screen the whole time anyway.
 */

import type { Character, EducationStage, GameState, JobDefinition } from './types';

/** Nobody pays for themselves before this. */
export const WORKING_AGE = 18;

/** A job ends here, and the pension starts. */
export const RETIREMENT_AGE = 65;

/** A flat state pension. v1 has no contributions model, and does not pretend to. */
export const PENSION = 12000;

const COST_BASE = 9000;
/** Costs creep up with age: a household, then dependants, then care. */
const COST_PER_YEAR_OVER_WORKING_AGE = 120;
/** A retired household spends less. */
const RETIREMENT_COST_FACTOR = 0.8;

/**
 * Education as an ordered scale, so a job can ask for "at least this much".
 *
 * `droppedOut` deliberately ranks below `secondary`: leaving early is not the
 * same as finishing, and a job that wants a diploma should not accept one.
 */
const EDUCATION_RANK: Readonly<Record<EducationStage, number>> = {
  none: 0,
  primary: 1,
  droppedOut: 1,
  secondary: 2,
  highSchool: 3,
  university: 4,
  graduated: 5,
};

export function meetsEducation(
  stage: EducationStage,
  required: EducationStage,
): boolean {
  return EDUCATION_RANK[stage] >= EDUCATION_RANK[required];
}

/**
 * What a year of living costs.
 *
 * Nothing while somebody else is paying: a child at home, and a student who is
 * housed and fed by the course. Everyone else pays, and pays a little more each
 * year until they retire into a smaller household.
 */
export function costOfLiving(character: Character): number {
  const { age } = character;
  if (age < WORKING_AGE) return 0;
  if (character.education === 'university') return 0;
  const cost = COST_BASE + (age - WORKING_AGE) * COST_PER_YEAR_OVER_WORKING_AGE;
  return Math.round(age >= RETIREMENT_AGE ? cost * RETIREMENT_COST_FACTOR : cost);
}

/** What a year brings in: a salary, a pension, or nothing. */
export function annualIncome(character: Character): number {
  if (character.job) return character.job.salary;
  return character.age >= RETIREMENT_AGE ? PENSION : 0;
}

/** Can this character take this job today? */
export function isJobOpen(state: GameState, job: JobDefinition): boolean {
  const { character } = state;
  if (!character.alive) return false;
  if (character.age < job.minAge) return false;
  if (job.maxAge !== undefined && character.age > job.maxAge) return false;
  if (character.age >= RETIREMENT_AGE) return false;
  if (job.minSmarts !== undefined && character.stats.smarts < job.minSmarts) {
    return false;
  }
  if (job.minEducation !== undefined && !meetsEducation(character.education, job.minEducation)) {
    return false;
  }
  return true;
}

export function openJobs(
  state: GameState,
  jobs: readonly JobDefinition[],
): readonly JobDefinition[] {
  return jobs.filter((job) => isJobOpen(state, job));
}

/**
 * Why this job is closed, in the player's words.
 *
 * A locked row with no reason teaches nothing. A locked row that says "needs a
 * degree" teaches the whole progression system in one line.
 */
export function jobRequirementText(state: GameState, job: JobDefinition): string | null {
  const { character } = state;
  if (character.age < job.minAge) return `Open from ${job.minAge}`;
  if (job.maxAge !== undefined && character.age > job.maxAge) return 'You are past this one';
  if (character.age >= RETIREMENT_AGE) return 'You have retired';
  if (job.minSmarts !== undefined && character.stats.smarts < job.minSmarts) {
    return `Needs ${job.minSmarts} smarts`;
  }
  if (job.minEducation !== undefined && !meetsEducation(character.education, job.minEducation)) {
    return EDUCATION_LABEL[job.minEducation];
  }
  return null;
}

/** How a requirement is written on screen. One whole phrase per stage. */
const EDUCATION_LABEL: Readonly<Record<EducationStage, string>> = {
  none: 'No schooling needed',
  primary: 'Needs primary school',
  secondary: 'Needs secondary school',
  droppedOut: 'Needs schooling',
  highSchool: 'Needs a finished school career',
  university: 'Needs university experience',
  graduated: 'Needs a degree',
};
