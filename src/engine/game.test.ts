import { describe, expect, it } from 'vitest';
import { MAX_AGE, SAVE_VERSION } from './constants';
import { advanceYear, appendLog, applyOutcome, newGame } from './game';
import type { EventOutcome, GameState } from './types';
import {
  NO_EVENTS,
  TEST_COUNTRY,
  TEST_NAMES,
  startLife,
  withCharacter,
  withStats,
} from './testSupport';

/** Run a whole life without any events, and report how it ended. */
function runToDeath(seed: number): { age: number; cause: string | null; years: number } {
  let state = startLife(seed);
  let years = 0;
  while (state.character.alive && years <= MAX_AGE + 5) {
    state = advanceYear(state, NO_EVENTS);
    years += 1;
  }
  return { age: state.character.age, cause: state.character.causeOfDeath, years };
}

describe('newGame', () => {
  it('produces an identical life for an identical seed', () => {
    expect(startLife(42)).toEqual(startLife(42));
  });

  it('produces a different life for a different seed', () => {
    const lives = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      lives.add(JSON.stringify(startLife(seed).character.stats));
    }
    expect(lives.size).toBeGreaterThan(30);
  });

  it('starts a valid, saveable state', () => {
    const state = startLife(5, 1994);
    expect(state.saveVersion).toBe(SAVE_VERSION);
    expect(state.seed).toBe(5);
    expect(state.currentYear).toBe(1994);
    expect(state.character.birthYear).toBe(1994);
    expect(state.character.age).toBe(0);
    expect(state.character.money).toBe(0);
    expect(state.character.job).toBeNull();
    expect(state.character.education).toBe('none');
    expect(state.character.alive).toBe(true);
    expect(state.character.causeOfDeath).toBeNull();
    expect(state.pendingChoice).toBeNull();
    expect(state.firedEventIds).toEqual([]);
  });

  it('draws the name from the pool it was given, never from the engine', () => {
    const state = startLife(3);
    const first = state.character.gender === 'male' ? 'Alan' : 'Beth';
    expect(state.character.name).toBe(`${first} Cole`);
    expect(state.character.country).toBe(TEST_COUNTRY);
  });

  it('opens the log with the birth', () => {
    const state = startLife(11, 1980);
    expect(state.log).toHaveLength(1);
    expect(state.log[0]?.age).toBe(0);
    expect(state.log[0]?.year).toBe(1980);
    expect(state.log[0]?.text).toContain('You were born');
  });

  it('hands out ids from state, so two runs of a seed match exactly', () => {
    const a = newGame({ seed: 8, startYear: 2000, names: TEST_NAMES, country: 'X' });
    const b = newGame({ seed: 8, startYear: 2000, names: TEST_NAMES, country: 'X' });
    expect(a.character.id).toBe(b.character.id);
    expect(a.log[0]?.id).toBe(b.log[0]?.id);
    expect(a.nextEntityId).toBe(b.nextEntityId);
    // One character, one opening line, and everyone born before them.
    expect(a.nextEntityId).toBe(2 + a.character.relationships.length + 1);
  });

  it('rolls stats inside the scale', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const { stats } = startLife(seed).character;
      for (const value of Object.values(stats)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe('advanceYear', () => {
  it('moves the age and the calendar together', () => {
    const state = advanceYear(startLife(2, 2000), NO_EVENTS);
    expect(state.character.age).toBe(1);
    expect(state.currentYear).toBe(2001);
  });

  it('advances the generator, so the next year differs', () => {
    const first = startLife(2);
    const second = advanceYear(first, NO_EVENTS);
    expect(second.rngState).not.toBe(first.rngState);
  });

  it('replays exactly from a saved generator state', () => {
    // The save-file guarantee, at the level of a whole year rather than a roll.
    let direct = startLife(19);
    for (let i = 0; i < 12; i += 1) direct = advanceYear(direct, NO_EVENTS);

    let resumed = startLife(19);
    for (let i = 0; i < 5; i += 1) resumed = advanceYear(resumed, NO_EVENTS);
    resumed = JSON.parse(JSON.stringify(resumed)) as GameState;
    for (let i = 0; i < 7; i += 1) resumed = advanceYear(resumed, NO_EVENTS);

    expect(resumed).toEqual(direct);
  });

  it('refuses to age a dead character', () => {
    const dead = withCharacter(startLife(2), { alive: false, causeOfDeath: 'x' });
    expect(advanceYear(dead, NO_EVENTS)).toBe(dead);
  });

  it('refuses to age while a choice is open', () => {
    const blocked: GameState = {
      ...startLife(2),
      pendingChoice: { eventId: 'anything', text: 'Pick one.' },
    };
    expect(advanceYear(blocked, NO_EVENTS)).toBe(blocked);
  });

  it('kills a character whose health runs out', () => {
    const failing = withStats(withCharacter(startLife(2), { age: 60 }), { health: 1 });
    let state = failing;
    for (let i = 0; i < 10 && state.character.alive; i += 1) state = advanceYear(state, NO_EVENTS);

    expect(state.character.alive).toBe(false);
    expect(state.character.causeOfDeath).not.toBeNull();
  });

  it('writes one closing line when the life ends', () => {
    const failing = withStats(withCharacter(startLife(4), { age: 70 }), { health: 0 });
    const state = advanceYear(failing, NO_EVENTS);
    const last = state.log[state.log.length - 1];
    expect(state.character.alive).toBe(false);
    expect(last?.text).toContain('You died at');
    expect(last?.tone).toBe('negative');
  });

  it('always terminates, within the hard age cap', () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const result = runToDeath(seed);
      expect(result.cause).not.toBeNull();
      expect(result.age).toBeLessThanOrEqual(MAX_AGE);
    }
  });

  it('produces a plausible spread of lifespans', () => {
    const ages: number[] = [];
    for (let seed = 1; seed <= 300; seed += 1) ages.push(runToDeath(seed).age);
    const mean = ages.reduce((sum, age) => sum + age, 0) / ages.length;

    // Without events pushing stats around, drift alone should land most lives
    // in a recognisably human range rather than at either extreme.
    expect(mean).toBeGreaterThan(55);
    expect(mean).toBeLessThan(95);
    expect(Math.max(...ages) - Math.min(...ages)).toBeGreaterThan(20);
  });
});

describe('applyOutcome', () => {
  const base = (extra: Partial<EventOutcome> = {}): EventOutcome => ({
    text: 'Something happened.',
    tone: 'neutral',
    ...extra,
  });

  it('writes one log line carrying the year, age, and tone', () => {
    const state = withCharacter(startLife(1, 2000), { age: 7 });
    const next = applyOutcome(state, base({ tone: 'positive' }));
    const entry = next.log[next.log.length - 1];

    expect(next.log).toHaveLength(state.log.length + 1);
    expect(entry?.text).toBe('Something happened.');
    expect(entry?.tone).toBe('positive');
    expect(entry?.age).toBe(7);
    expect(entry?.year).toBe(2000);
  });

  it('applies stat deltas through the clamp', () => {
    const state = withStats(startLife(1), { happiness: 95 });
    const next = applyOutcome(state, base({ statDeltas: { happiness: 20 } }));
    expect(next.character.stats.happiness).toBe(100);
  });

  it('composes two outcomes in the same year rather than overwriting', () => {
    const state = withStats(startLife(1), { smarts: 50 });
    const once = applyOutcome(state, base({ statDeltas: { smarts: 5 } }));
    const twice = applyOutcome(once, base({ statDeltas: { smarts: -2 } }));
    expect(twice.character.stats.smarts).toBe(53);
  });

  it('moves money and allows a negative balance', () => {
    const next = applyOutcome(startLife(1), base({ moneyDelta: -400 }));
    expect(next.character.money).toBe(-400);
  });

  it('remembers the high-water mark of money', () => {
    let state = applyOutcome(startLife(1), base({ moneyDelta: 5000 }));
    state = applyOutcome(state, base({ moneyDelta: -4500 }));
    expect(state.character.money).toBe(500);
    expect(state.peakMoney).toBe(5000);
  });

  it('adds a relationship with an engine-assigned id', () => {
    const next = applyOutcome(
      startLife(1),
      base({
        relationshipOps: [
          {
            kind: 'add',
            relationship: { name: 'Dana', type: 'friend', gender: 'female', age: 8, closeness: 60 },
          },
        ],
      }),
    );
    const friend = next.character.relationships.at(-1);
    expect(friend?.name).toBe('Dana');
    expect(friend?.alive).toBe(true);
    expect(friend?.id).toMatch(/^rel-\d+$/);
    expect(next.nextEntityId).toBeGreaterThan(startLife(1).nextEntityId);
  });

  it('shifts, kills, and removes an existing relationship', () => {
    let state = applyOutcome(
      startLife(1),
      base({
        relationshipOps: [
          {
            kind: 'add',
            relationship: { name: 'Dana', type: 'friend', gender: 'female', age: 8, closeness: 95 },
          },
        ],
      }),
    );
    const id = state.character.relationships.at(-1)?.id ?? '';

    state = applyOutcome(state, base({ relationshipOps: [{ kind: 'closeness', id, delta: 40 }] }));
    expect(state.character.relationships.at(-1)?.closeness).toBe(100);

    state = applyOutcome(state, base({ relationshipOps: [{ kind: 'kill', id }] }));
    expect(state.character.relationships.at(-1)?.alive).toBe(false);

    const before = state.character.relationships.length;
    state = applyOutcome(state, base({ relationshipOps: [{ kind: 'remove', id }] }));
    expect(state.character.relationships).toHaveLength(before - 1);
  });

  it('sets, raises, and clears a job', () => {
    const job = { definitionId: 'clerk', title: 'Clerk', salary: 24000, yearsHeld: 0 };
    let state = applyOutcome(startLife(1), base({ job: { kind: 'set', job } }));
    expect(state.character.job?.title).toBe('Clerk');

    state = applyOutcome(state, base({ job: { kind: 'raise', amount: 2000 } }));
    expect(state.character.job?.salary).toBe(26000);

    state = applyOutcome(state, base({ job: { kind: 'quit' } }));
    expect(state.character.job).toBeNull();
  });

  it('ignores a raise for a character with no job instead of crashing', () => {
    const next = applyOutcome(startLife(1), base({ job: { kind: 'raise', amount: 500 } }));
    expect(next.character.job).toBeNull();
  });

  it('moves the education stage', () => {
    const next = applyOutcome(startLife(1), base({ education: 'university' }));
    expect(next.character.education).toBe('university');
  });

  it('kills on an explicit cause', () => {
    const next = applyOutcome(startLife(1), base({ death: 'a car accident' }));
    expect(next.character.alive).toBe(false);
    expect(next.character.causeOfDeath).toBe('a car accident');
  });

  it('kills when an outcome empties the health bar, with no death field', () => {
    const state = withStats(startLife(1), { health: 10 });
    const next = applyOutcome(state, base({ statDeltas: { health: -30 } }));
    expect(next.character.alive).toBe(false);
    expect(next.character.causeOfDeath).toBe('declining health');
  });

  it('leaves the state it was given untouched', () => {
    const state = startLife(1);
    const snapshot = JSON.stringify(state);
    applyOutcome(state, base({ statDeltas: { health: -50 }, moneyDelta: 100 }));
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('appendLog', () => {
  it('adds a line and nothing else', () => {
    const state = startLife(1);
    const next = appendLog(state, 'A quiet year.', 'neutral');
    expect(next.log).toHaveLength(state.log.length + 1);
    expect(next.character).toEqual(state.character);
  });
});
