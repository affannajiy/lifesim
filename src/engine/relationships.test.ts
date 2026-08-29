import { describe, expect, it } from 'vitest';
import { advanceYear, interact, interactionBlockedReason } from './game';
import {
  GIFT_COST,
  INTERACTIONS,
  ageRelationships,
  bereavementOutcome,
  createFamily,
  findInteraction,
  relationLabel,
} from './relationships';
import { createRng } from './rng';
import { NO_EVENTS, TEST_NAMES, startLife, withCharacter } from './testSupport';
import type { GameState, Relationship } from './types';

function person(patch: Partial<Relationship> = {}): Relationship {
  return {
    id: 'rel-1',
    name: 'Sam Cole',
    type: 'sibling',
    gender: 'male',
    age: 30,
    closeness: 50,
    alive: true,
    ...patch,
  };
}

describe('relationLabel', () => {
  it('uses a whole relation word, not a stem', () => {
    expect(relationLabel(person({ type: 'mother', gender: 'female' }))).toBe('mother');
    expect(relationLabel(person({ type: 'sibling', gender: 'male' }))).toBe('brother');
    expect(relationLabel(person({ type: 'sibling', gender: 'female' }))).toBe('sister');
    expect(relationLabel(person({ type: 'child', gender: 'female' }))).toBe('daughter');
    expect(relationLabel(person({ type: 'friend' }))).toBe('friend');
  });
});

describe('createFamily', () => {
  it('always gives two parents and at most two siblings', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const family = createFamily(createRng(seed), TEST_NAMES, 'Cole');
      const types = family.map((member) => member.type);
      expect(types.filter((type) => type === 'mother')).toHaveLength(1);
      expect(types.filter((type) => type === 'father')).toHaveLength(1);
      expect(types.filter((type) => type === 'sibling').length).toBeLessThanOrEqual(2);
    }
  });

  it('gives everyone the character surname and a plausible age', () => {
    const family = createFamily(createRng(9), TEST_NAMES, 'Cole');
    for (const member of family) {
      expect(member.name.endsWith(' Cole')).toBe(true);
      expect(member.age).toBeGreaterThan(0);
      expect(member.closeness).toBeGreaterThan(0);
    }
  });

  it('is deterministic for a seed', () => {
    expect(createFamily(createRng(3), TEST_NAMES, 'Cole')).toEqual(
      createFamily(createRng(3), TEST_NAMES, 'Cole'),
    );
  });

  it('puts the family in the life the moment it starts', () => {
    const state = startLife(12);
    const types = state.character.relationships.map((r) => r.type);
    expect(types).toContain('mother');
    expect(types).toContain('father');
    expect(state.character.relationships.every((r) => r.alive)).toBe(true);
  });
});

describe('ageRelationships', () => {
  it('ages everyone living by exactly one year', () => {
    const { relationships } = ageRelationships(
      [person({ id: 'a', age: 40 }), person({ id: 'b', age: 41 })],
      createRng(1),
    );
    expect(relationships.map((r) => r.age)).toEqual([41, 42]);
  });

  it('leaves the dead alone', () => {
    const dead = person({ age: 80, alive: false });
    const { relationships, deaths } = ageRelationships([dead], createRng(1));
    expect(relationships[0]).toEqual(dead);
    expect(deaths).toEqual([]);
  });

  it('spends exactly one draw per living person', () => {
    const rng = createRng(5);
    ageRelationships([person({ id: 'a' }), person({ id: 'b', alive: false })], rng);
    const reference = createRng(5);
    reference.next();
    expect(rng.state()).toBe(reference.state());
  });

  it('eventually takes the very old, with a line naming them', () => {
    const rng = createRng(2);
    let people = [person({ age: 110, type: 'mother', gender: 'female', name: 'Iris Cole' })];
    let text = '';
    for (let year = 0; year < 20 && text === ''; year += 1) {
      const result = ageRelationships(people, rng);
      people = [...result.relationships];
      text = result.deaths[0]?.text ?? '';
    }
    expect(text).toMatch(/^Iris Cole, your mother, died at \d+\.$/);
    expect(people[0]?.alive).toBe(false);
  });
});

describe('bereavementOutcome', () => {
  it('hurts more when you were closer', () => {
    const distant = bereavementOutcome(person({ closeness: 5 }), 'x');
    const close = bereavementOutcome(person({ closeness: 100 }), 'x');
    expect(close.statDeltas?.happiness ?? 0).toBeLessThan(distant.statDeltas?.happiness ?? 0);
    expect(distant.statDeltas?.happiness ?? 0).toBeLessThan(0);
  });
});

describe('interactions', () => {
  const familyOf = (state: GameState): Relationship =>
    state.character.relationships[0] as Relationship;

  it('offers exactly the four documented actions', () => {
    expect(INTERACTIONS.map((i) => i.id)).toEqual([
      'spendTime',
      'compliment',
      'argue',
      'gift',
    ]);
  });

  it('raises closeness when you spend time', () => {
    const state = startLife(4);
    const target = familyOf(state);
    const after = interact(state, target.id, 'spendTime');
    const updated = after.character.relationships.find((r) => r.id === target.id);

    expect(updated?.closeness ?? 0).toBeGreaterThan(target.closeness);
    expect(after.log.at(-1)?.text).toContain(target.name);
  });

  it('lowers closeness and happiness when you argue', () => {
    const state = startLife(4);
    const target = familyOf(state);
    const after = interact(state, target.id, 'argue');
    const updated = after.character.relationships.find((r) => r.id === target.id);

    expect(updated?.closeness ?? 100).toBeLessThan(target.closeness);
    expect(after.character.stats.happiness).toBeLessThan(state.character.stats.happiness);
  });

  it('charges for a gift, and refuses one that cannot be afforded', () => {
    const broke = startLife(4);
    expect(interact(broke, familyOf(broke).id, 'gift')).toBe(broke);

    const funded = withCharacter(broke, { money: GIFT_COST });
    const after = interact(funded, familyOf(funded).id, 'gift');
    expect(after.character.money).toBe(0);
  });

  it('allows only one interaction per person per year', () => {
    const state = startLife(4);
    const target = familyOf(state);
    const once = interact(state, target.id, 'spendTime');

    expect(once.interactedThisYear).toContain(target.id);
    expect(interact(once, target.id, 'spendTime')).toBe(once);
    expect(interactionBlockedReason(once, target)).toBe(
      'You have already seen them this year.',
    );
  });

  it('frees everyone again when the year turns', () => {
    const state = startLife(4);
    const spent = interact(state, familyOf(state).id, 'spendTime');
    const nextYear = advanceYear(spent, NO_EVENTS);
    expect(nextYear.interactedThisYear).toEqual([]);
  });

  it('refuses somebody who has died', () => {
    const state = startLife(4);
    const target = familyOf(state);
    const bereaved: GameState = withCharacter(state, {
      relationships: state.character.relationships.map((r) =>
        r.id === target.id ? { ...r, alive: false } : r,
      ),
    });
    expect(interact(bereaved, target.id, 'spendTime')).toBe(bereaved);
  });

  it('refuses while a decision is open, and says why', () => {
    const state = startLife(4);
    const blocked: GameState = {
      ...state,
      pendingChoice: { eventId: 'x', text: 'Well?' },
    };
    expect(interact(blocked, familyOf(blocked).id, 'spendTime')).toBe(blocked);
    expect(interactionBlockedReason(blocked, familyOf(blocked))).toBe(
      'Answer the open decision first.',
    );
  });

  it('ignores an unknown person or action rather than throwing', () => {
    const state = startLife(4);
    expect(interact(state, 'rel-does-not-exist', 'spendTime')).toBe(state);
    expect(interact(state, familyOf(state).id, 'teleport')).toBe(state);
    expect(findInteraction('teleport')).toBeUndefined();
  });

  it('advances the generator, so two interactions differ', () => {
    const state = startLife(4);
    const after = interact(state, familyOf(state).id, 'compliment');
    expect(after.rngState).not.toBe(state.rngState);
  });
});

describe('relationships across a whole life', () => {
  it('buries the parents before the character, in most lives', () => {
    let outlived = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      let state = startLife(seed);
      while (state.character.alive) state = advanceYear(state, NO_EVENTS);
      const parents = state.character.relationships.filter(
        (r) => r.type === 'mother' || r.type === 'father',
      );
      if (parents.every((parent) => !parent.alive)) outlived += 1;
    }
    expect(outlived).toBeGreaterThan(40);
  });

  it('writes a line when somebody dies', () => {
    let state = startLife(3);
    while (state.character.alive && !state.log.some((e) => e.text.includes('died at'))) {
      state = advanceYear(state, NO_EVENTS);
    }
    expect(state.log.some((entry) => entry.text.includes('died at'))).toBe(true);
  });
});
