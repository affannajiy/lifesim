import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { SAVE_VERSION } from './constants';
import { advanceYear } from './game';
import { MAX_SAVE_BYTES, migrateSave, parseSave, saveFileName, serializeSave } from './save';
import { startLife, withCharacter } from './testSupport';
import type { GameState } from './types';

/** A save that has actually been lived in, rather than a fresh one. */
function livedLife(seed = 21, years = 25): GameState {
  let state = startLife(seed);
  for (let i = 0; i < years && state.character.alive; i += 1) {
    state = advanceYear(state, CONTENT);
  }
  return state;
}

/** The serialised save as a mutable object, for corrupting one field at a time. */
function asObject(state: GameState): Record<string, unknown> {
  return JSON.parse(serializeSave(state)) as Record<string, unknown>;
}

describe('round trip', () => {
  it('returns exactly the state it was given', () => {
    const state = livedLife();
    const result = parseSave(serializeSave(state));

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state).toEqual(state);
  });

  it('survives a life that is mid-decision', () => {
    let state = startLife(6);
    for (let i = 0; i < 40 && state.pendingChoice === null && state.character.alive; i += 1) {
      state = advanceYear(state, CONTENT);
    }
    const result = parseSave(serializeSave(state));

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.pendingChoice).toEqual(state.pendingChoice);
  });

  it('carries on the same life after a reload', () => {
    // The point of the whole exercise: loading a save and continuing must give
    // the same years as never having stopped.
    const start = livedLife(33, 10);

    let uninterrupted = start;
    for (let i = 0; i < 10; i += 1) uninterrupted = advanceYear(uninterrupted, CONTENT);

    const reloaded = parseSave(serializeSave(start));
    expect(reloaded.ok).toBe(true);
    if (!reloaded.ok) return;

    let resumed = reloaded.state;
    for (let i = 0; i < 10; i += 1) resumed = advanceYear(resumed, CONTENT);

    expect(resumed).toEqual(uninterrupted);
  });

  it('writes a file name from an allowlist, never from the name as typed', () => {
    const state = withCharacter(startLife(1), { name: '../../etc/passwd <script>' });
    const name = saveFileName(state);

    expect(name).toMatch(/^life-[a-z0-9-]*-\d+\.json$/);
    expect(name).not.toContain('/');
    expect(name).not.toContain('<');
  });

  it('names an unnamed character rather than producing "life--0.json"', () => {
    expect(saveFileName(withCharacter(startLife(1), { name: '???' }))).toContain('unnamed');
  });
});

describe('versioning', () => {
  it('refuses a save from a newer build, and says what to do', () => {
    const save = { ...asObject(startLife(1)), saveVersion: SAVE_VERSION + 1 };
    const result = migrateSave(save);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain('newer version');
      expect(result.reason).toContain('Update the game');
    }
  });

  it('refuses a save with no version at all', () => {
    const save = asObject(startLife(1));
    delete save.saveVersion;
    expect(migrateSave(save).ok).toBe(false);
  });
});

describe('rejecting damaged and hostile input', () => {
  it('refuses something that is not JSON', () => {
    const result = parseSave('not json at all {');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('valid JSON');
  });

  it('refuses a value that is not an object', () => {
    for (const text of ['null', '42', '"a string"', '[]', 'true']) {
      expect(parseSave(text).ok).toBe(false);
    }
  });

  it('refuses a file larger than the cap without parsing it', () => {
    const huge = `{"saveVersion":1,"padding":"${'x'.repeat(MAX_SAVE_BYTES)}"}`;
    const result = parseSave(huge);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('too large');
  });

  it('refuses a missing field, and names it', () => {
    const save = asObject(startLife(1));
    delete save.character;
    const result = migrateSave(save);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('character');
  });

  it('refuses a stat outside the scale rather than quietly clamping it', () => {
    const save = asObject(startLife(1));
    const character = save.character as Record<string, unknown>;
    character.stats = { health: 900, happiness: 50, smarts: 50, looks: 50 };

    const result = migrateSave(save);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('health');
  });

  it('refuses a value from outside the allowed set', () => {
    const save = asObject(startLife(1));
    (save.character as Record<string, unknown>).education = 'wizard-school';
    expect(migrateSave(save).ok).toBe(false);
  });

  it('refuses a list longer than a life could produce', () => {
    const save = asObject(startLife(1));
    save.log = new Array(100000).fill({
      id: 'x',
      year: 2000,
      age: 1,
      text: 'x',
      tone: 'neutral',
    });
    const result = migrateSave(save);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('more entries');
  });

  it('refuses text longer than any line the game writes', () => {
    const save = asObject(startLife(1));
    (save.character as Record<string, unknown>).name = 'A'.repeat(5000);
    expect(migrateSave(save).ok).toBe(false);
  });

  it('refuses a number that is not finite', () => {
    const save = asObject(startLife(1));
    save.peakMoney = Number.MAX_VALUE;
    expect(migrateSave(save).ok).toBe(false);
  });

  it('normalises a damaged generator state instead of rejecting the life', () => {
    // Every 32-bit value is a legitimate generator state, so this is the one
    // field where reading loosely is correct rather than lenient.
    const save = asObject(startLife(1));
    save.rngState = -12.7;

    const result = migrateSave(save);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Number.isInteger(result.state.rngState)).toBe(true);
      expect(result.state.rngState).toBeGreaterThanOrEqual(0);
    }
  });

  it('drops a field the game does not know about', () => {
    const save = asObject(startLife(1));
    save.adminMode = true;
    save.money = 999999999;

    const result = migrateSave(save);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect('adminMode' in result.state).toBe(false);
      expect(result.state.character.money).toBe(0);
    }
  });

  it('does not let a save file poison the object prototype', () => {
    const result = parseSave(
      '{"saveVersion":1,"__proto__":{"polluted":true},"character":{}}',
    );

    expect(result.ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('never leaks an internal detail in the message it shows', () => {
    const save = asObject(startLife(1));
    save.character = 'not an object';
    const result = migrateSave(save);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).not.toMatch(/\bat .*\.ts:/);
      expect(result.reason).not.toContain('undefined');
      expect(result.reason.length).toBeLessThan(300);
    }
  });

  it('reads a save whose pending event no longer exists, so the game can recover', () => {
    // Validation must not reject a life just because content moved on. The
    // engine handles the dangling reference when the choice is resolved.
    const save = asObject(startLife(1));
    save.pendingChoice = { eventId: 'removed-in-a-later-build', text: 'Well?' };
    expect(migrateSave(save).ok).toBe(true);
  });
});
