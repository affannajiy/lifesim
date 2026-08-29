import { describe, expect, it } from 'vitest';
import { JOBS } from '../content/jobs';
import { advanceYear, quitJob, takeJob } from './game';
import {
  PENSION,
  RETIREMENT_AGE,
  WORKING_AGE,
  annualIncome,
  costOfLiving,
  isJobOpen,
  jobRequirementText,
  meetsEducation,
  openJobs,
} from './money';
import { NO_EVENTS, startLife, withCharacter, withStats } from './testSupport';
import type { Content, GameState, Job, JobDefinition } from './types';

const WORLD: Content = { events: [], jobs: JOBS, ribbons: [] };

const clerk: JobDefinition = { id: 'clerk', title: 'Clerk', salary: 30000, minAge: 18 };

function held(salary: number): Job {
  return { definitionId: 'clerk', title: 'Clerk', salary, yearsHeld: 0 };
}

const adult = (patch: Partial<GameState['character']> = {}): GameState =>
  withCharacter(startLife(1), { age: 30, education: 'highSchool', ...patch });

describe('costOfLiving', () => {
  it('costs a child nothing', () => {
    for (let age = 0; age < WORKING_AGE; age += 1) {
      expect(costOfLiving(adult({ age }).character)).toBe(0);
    }
  });

  it('costs a student nothing, because the course is keeping them', () => {
    expect(costOfLiving(adult({ age: 20, education: 'university' }).character)).toBe(0);
  });

  it('rises with age', () => {
    const at20 = costOfLiving(adult({ age: 20 }).character);
    const at40 = costOfLiving(adult({ age: 40 }).character);
    expect(at40).toBeGreaterThan(at20);
    expect(at20).toBeGreaterThan(0);
  });

  it('drops on retirement', () => {
    const working = costOfLiving(adult({ age: RETIREMENT_AGE - 1 }).character);
    const retired = costOfLiving(adult({ age: RETIREMENT_AGE }).character);
    expect(retired).toBeLessThan(working);
  });
});

describe('annualIncome', () => {
  it('pays the salary of the job held', () => {
    expect(annualIncome(adult({ job: held(31000) }).character)).toBe(31000);
  });

  it('pays nothing to an adult with no job', () => {
    expect(annualIncome(adult({ age: 30, job: null }).character)).toBe(0);
  });

  it('pays a pension after retirement', () => {
    expect(annualIncome(adult({ age: RETIREMENT_AGE, job: null }).character)).toBe(PENSION);
  });
});

describe('meetsEducation', () => {
  it('accepts an equal or higher stage', () => {
    expect(meetsEducation('graduated', 'highSchool')).toBe(true);
    expect(meetsEducation('highSchool', 'highSchool')).toBe(true);
  });

  it('rejects a lower one', () => {
    expect(meetsEducation('secondary', 'highSchool')).toBe(false);
  });

  it('does not treat dropping out as finishing', () => {
    expect(meetsEducation('droppedOut', 'highSchool')).toBe(false);
    expect(meetsEducation('droppedOut', 'secondary')).toBe(false);
  });
});

describe('isJobOpen', () => {
  it('holds the age floor', () => {
    expect(isJobOpen(adult({ age: 17 }), clerk)).toBe(false);
    expect(isJobOpen(adult({ age: 18 }), clerk)).toBe(true);
  });

  it('holds a smarts floor', () => {
    const demanding: JobDefinition = { ...clerk, minSmarts: 80 };
    expect(isJobOpen(withStats(adult(), { smarts: 79 }), demanding)).toBe(false);
    expect(isJobOpen(withStats(adult(), { smarts: 80 }), demanding)).toBe(true);
  });

  it('holds an education floor', () => {
    const graduate: JobDefinition = { ...clerk, minEducation: 'graduated' };
    expect(isJobOpen(adult({ education: 'highSchool' }), graduate)).toBe(false);
    expect(isJobOpen(adult({ education: 'graduated' }), graduate)).toBe(true);
  });

  it('closes everything to somebody who has retired or died', () => {
    expect(isJobOpen(adult({ age: RETIREMENT_AGE }), clerk)).toBe(false);
    expect(isJobOpen(adult({ alive: false }), clerk)).toBe(false);
  });

  it('gives a reason for every closed job, and none for an open one', () => {
    expect(jobRequirementText(adult({ age: 17 }), clerk)).toBe('Open from 18');
    expect(jobRequirementText(adult(), clerk)).toBeNull();
    expect(
      jobRequirementText(adult({ education: 'highSchool' }), {
        ...clerk,
        minEducation: 'graduated',
      }),
    ).toBe('Needs a degree');
  });
});

describe('openJobs against the shipped ladder', () => {
  it('offers a teenager only part-time work', () => {
    const teenager = adult({ age: 16, education: 'secondary' });
    const open = openJobs(teenager, JOBS);
    expect(open.length).toBeGreaterThan(0);
    expect(open.every((job) => job.partTime === true)).toBe(true);
  });

  it('offers an average school leaver a living, but not a profession', () => {
    const leaver = withStats(adult({ age: 19, education: 'highSchool' }), { smarts: 50 });
    const open = openJobs(leaver, JOBS);
    expect(open.some((job) => job.salary >= 24000)).toBe(true);
    expect(open.every((job) => job.salary < 48000)).toBe(true);
  });

  it('opens the top of the ladder to a bright graduate', () => {
    const graduate = withStats(adult({ age: 35, education: 'graduated' }), { smarts: 95 });
    expect(openJobs(graduate, JOBS).some((job) => job.salary >= 100000)).toBe(true);
  });

  it('gives every job a unique id and a positive salary', () => {
    const ids = JOBS.map((job) => job.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const job of JOBS) expect(job.salary).toBeGreaterThan(0);
  });
});

describe('taking and leaving a job', () => {
  it('takes an open job and says so', () => {
    const after = takeJob(adult({ age: 19 }), WORLD, 'warehouse-operative');
    expect(after.character.job?.definitionId).toBe('warehouse-operative');
    expect(after.log.at(-1)?.text).toContain('Warehouse operative');
  });

  it('refuses a job the character does not qualify for', () => {
    const state = adult({ age: 19, education: 'highSchool' });
    expect(takeJob(state, WORLD, 'consultant-physician')).toBe(state);
  });

  it('refuses an unknown job, and refuses to re-take the current one', () => {
    const state = takeJob(adult({ age: 19 }), WORLD, 'warehouse-operative');
    expect(takeJob(state, WORLD, 'not-a-job')).toBe(state);
    expect(takeJob(state, WORLD, 'warehouse-operative')).toBe(state);
  });

  it('leaves a job, and does nothing when there is none', () => {
    const employed = takeJob(adult({ age: 19 }), WORLD, 'warehouse-operative');
    const left = quitJob(employed);
    expect(left.character.job).toBeNull();
    expect(quitJob(left)).toBe(left);
  });
});

describe('money over a year', () => {
  it('pays a salary and charges the cost of living', () => {
    const employed = withCharacter(adult({ age: 30 }), { job: held(40000), money: 0 });
    const after = advanceYear(employed, NO_EVENTS);
    expect(after.character.money).toBe(40000 - costOfLiving(after.character));
  });

  it('counts a year of service', () => {
    const employed = withCharacter(adult({ age: 30 }), { job: held(40000) });
    expect(advanceYear(employed, NO_EVENTS).character.job?.yearsHeld).toBe(1);
  });

  it('lets a childhood pass without charging for it', () => {
    const child = withCharacter(startLife(2), { age: 8 });
    expect(advanceYear(child, NO_EVENTS).character.money).toBe(child.character.money);
  });

  it('retires the character at the retirement age, with a line saying so', () => {
    const nearly = withCharacter(adult({ age: RETIREMENT_AGE - 1 }), {
      job: { ...held(50000), yearsHeld: 20 },
    });
    const after = advanceYear(nearly, NO_EVENTS);
    expect(after.character.job).toBeNull();
    expect(after.log.some((entry) => entry.text.includes('You retired at'))).toBe(true);
  });

  it('pays a pension to somebody who has retired', () => {
    const retired = withCharacter(adult({ age: 70 }), { job: null, money: 0 });
    const after = advanceYear(retired, NO_EVENTS);
    expect(after.character.money).toBe(PENSION - costOfLiving(after.character));
  });

  it('lets the balance go negative, and says what happened', () => {
    const broke = withCharacter(adult({ age: 30 }), { job: null, money: 0 });
    const after = advanceYear(broke, NO_EVENTS);

    expect(after.character.money).toBeLessThan(0);
    expect(after.log.some((entry) => entry.text.includes('could not cover'))).toBe(true);
  });

  it('wears a character down for every year they stay in debt', () => {
    let state = withStats(withCharacter(adult({ age: 30 }), { job: null, money: 0 }), {
      happiness: 90,
    });
    const before = state.character.stats.happiness;
    for (let i = 0; i < 3 && state.character.alive; i += 1) {
      state = advanceYear(state, NO_EVENTS);
    }
    expect(state.character.stats.happiness).toBeLessThan(before);
  });

  it('remembers the high-water mark after the money is gone', () => {
    let state = withCharacter(adult({ age: 30 }), { job: held(90000), money: 0 });
    state = advanceYear(state, NO_EVENTS);
    const peak = state.peakMoney;
    state = withCharacter(state, { money: 0, job: null });
    state = advanceYear(state, NO_EVENTS);

    expect(peak).toBeGreaterThan(0);
    expect(state.peakMoney).toBe(peak);
  });
});
