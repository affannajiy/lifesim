import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { RIBBONS } from '../content/ribbons';
import { advanceYear } from './game';
import { MAX_RIBBONS, awardRibbons, summarizeLife } from './summary';
import { NO_EVENTS, startLife, withCharacter, withStats } from './testSupport';
import type {
  GameState,
  LifeSummary,
  Relationship,
  RibbonDefinition,
} from './types';

/** A finished life, run on the real content. */
function completedLife(seed: number): GameState {
  let state = startLife(seed);
  let guard = 0;
  while (state.character.alive && guard < 200) {
    state = state.pendingChoice ? state : advanceYear(state, CONTENT);
    if (state.pendingChoice) {
      // A headless player who always takes the first option.
      state = { ...state, pendingChoice: null };
    }
    guard += 1;
  }
  return state;
}

function summaryWith(patch: Partial<LifeSummary>): LifeSummary {
  return { ...summarizeLife(startLife(1)), ...patch };
}

const ribbon = (id: string, priority: number, earned: boolean): RibbonDefinition => ({
  id,
  title: id,
  description: id,
  priority,
  earned: () => earned,
});

describe('summarizeLife', () => {
  it('reports the ending', () => {
    const dead = withCharacter(startLife(1), {
      age: 82,
      alive: false,
      causeOfDeath: 'old age',
    });
    const summary = summarizeLife(dead);

    expect(summary.ageAtDeath).toBe(82);
    expect(summary.causeOfDeath).toBe('old age');
    expect(summary.name).toBe(dead.character.name);
    expect(summary.finalStats).toEqual(dead.character.stats);
  });

  it('keeps the high-water mark of money, not the last balance', () => {
    const state: GameState = {
      ...withCharacter(startLife(1), { money: -200 }),
      peakMoney: 480000,
    };
    const summary = summarizeLife(state);

    expect(summary.finalMoney).toBe(-200);
    expect(summary.peakMoney).toBe(480000);
  });

  it('finds the person they were closest to', () => {
    const state = startLife(1);
    const people = state.character.relationships;
    const withFavourite = withCharacter(state, {
      relationships: people.map((person, index) => ({
        ...person,
        closeness: index === 1 ? 97 : 20,
      })),
    });

    expect(summarizeLife(withFavourite).closest?.closeness).toBe(97);
  });

  it('counts who was lost', () => {
    const state = startLife(1);
    const bereaved = withCharacter(state, {
      relationships: state.character.relationships.map((person, index) => ({
        ...person,
        alive: index !== 0,
      })),
    });
    const summary = summarizeLife(bereaved);

    expect(summary.peopleKnown).toBe(state.character.relationships.length);
    expect(summary.peopleLost).toBe(1);
  });

  it('collects only the moments that were marked as moments', () => {
    const state = completedLife(11);
    const summary = summarizeLife(state);

    expect(summary.milestones.length).toBeGreaterThan(0);
    expect(summary.milestones.length).toBeLessThan(state.log.length);
    expect(summary.milestones.every((entry) => entry.milestone)).toBe(true);
    // Birth and death both count as moments, so both ends are present.
    expect(summary.milestones[0]?.text).toContain('You were born');
  });

  it('handles a life with nobody in it', () => {
    const alone = withCharacter(startLife(1), { relationships: [] });
    const summary = summarizeLife(alone);

    expect(summary.closest).toBeNull();
    expect(summary.peopleKnown).toBe(0);
  });

  it('describes a life still running without pretending it ended', () => {
    expect(summarizeLife(startLife(1)).causeOfDeath).toBe('a life still being lived');
  });
});

describe('awardRibbons', () => {
  it('awards only what was earned', () => {
    const awarded = awardRibbons(summaryWith({}), [
      ribbon('yes', 10, true),
      ribbon('no', 90, false),
    ]);
    expect(awarded.map((r) => r.id)).toEqual(['yes']);
  });

  it('takes the highest priority when more qualify than fit', () => {
    const awarded = awardRibbons(summaryWith({}), [
      ribbon('low', 1, true),
      ribbon('highest', 100, true),
      ribbon('high', 50, true),
      ribbon('middle', 25, true),
    ]);
    expect(awarded.map((r) => r.id)).toEqual(['highest', 'high', 'middle']);
    expect(awarded).toHaveLength(MAX_RIBBONS);
  });

  it('breaks a tie on content order, so the result is stable', () => {
    const awarded = awardRibbons(summaryWith({}), [
      ribbon('first', 10, true),
      ribbon('second', 10, true),
    ]);
    expect(awarded.map((r) => r.id)).toEqual(['first', 'second']);
  });

  it('returns nothing rather than inventing an award', () => {
    expect(awardRibbons(summaryWith({}), [ribbon('no', 1, false)])).toEqual([]);
  });
});

describe('the shipped ribbons', () => {
  it('have unique ids, a title, and a description', () => {
    const ids = RIBBONS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of RIBBONS) {
      expect(r.title.length).toBeGreaterThan(0);
      expect(/[.!]$/.test(r.description)).toBe(true);
    }
  });

  it('always say something about a life, however it went', () => {
    const bleak = summaryWith({
      ageAtDeath: 41,
      peakMoney: 0,
      yearsWorked: 0,
      yearsInDebt: 0,
      closest: null,
      finalStats: { health: 0, happiness: 40, smarts: 40, looks: 40 },
    });
    expect(awardRibbons(bleak, RIBBONS).length).toBeGreaterThan(0);
  });

  it('recognise a rich, well-loved, long life', () => {
    const confidant: Relationship = {
      id: 'rel-1',
      name: 'Iris Cole',
      type: 'sibling',
      gender: 'female',
      age: 88,
      closeness: 95,
      alive: false,
    };
    const good = summaryWith({
      ageAtDeath: 91,
      peakMoney: 900000,
      closest: confidant,
    });
    const ids = awardRibbons(good, RIBBONS).map((r) => r.id);

    expect(ids).toContain('loved');
    expect(ids.includes('wealthy') || ids.includes('long-life')).toBe(true);
    expect(ids).not.toContain('ordinary-life');
  });

  it('recognise a life that went badly, without gloating about it', () => {
    const hard = summaryWith({
      ageAtDeath: 29,
      peakMoney: 200,
      yearsInDebt: 9,
      finalStats: { health: 2, happiness: 12, smarts: 30, looks: 40 },
    });
    const ids = awardRibbons(hard, RIBBONS).map((r) => r.id);

    expect(ids).toContain('cut-short');
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThanOrEqual(MAX_RIBBONS);
  });

  it('never award more than the screen shows, across many real lives', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const summary = summarizeLife(completedLife(seed));
      const awarded = awardRibbons(summary, RIBBONS);
      expect(awarded.length).toBeGreaterThanOrEqual(1);
      expect(awarded.length).toBeLessThanOrEqual(MAX_RIBBONS);
    }
  });
});

describe('counters the summary depends on', () => {
  it('counts a year of work for each year in a job', () => {
    let state = withCharacter(startLife(1), {
      age: 30,
      job: { definitionId: 'x', title: 'Clerk', salary: 30000, yearsHeld: 0 },
    });
    for (let i = 0; i < 3; i += 1) state = advanceYear(state, NO_EVENTS);
    expect(state.yearsWorked).toBe(3);
  });

  it('counts a year of debt for each year in the red', () => {
    let state = withStats(withCharacter(startLife(1), { age: 30, money: 0, job: null }), {
      health: 100,
    });
    for (let i = 0; i < 3 && state.character.alive; i += 1) {
      state = advanceYear(state, NO_EVENTS);
    }
    expect(state.yearsInDebt).toBe(3);
  });

  it('counts neither for a childhood', () => {
    let state = withCharacter(startLife(1), { age: 5 });
    for (let i = 0; i < 5; i += 1) state = advanceYear(state, NO_EVENTS);
    expect(state.yearsWorked).toBe(0);
    expect(state.yearsInDebt).toBe(0);
  });
});
