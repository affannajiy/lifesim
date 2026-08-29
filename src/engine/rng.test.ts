import { describe, expect, it } from 'vitest';
import { createRng, normalizeSeed } from './rng';

/** Draw `count` floats from a fresh generator on `seed`. */
function sequence(seed: number, count: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => rng.next());
}

describe('createRng determinism', () => {
  it('produces the same sequence for the same seed', () => {
    expect(sequence(12345, 50)).toEqual(sequence(12345, 50));
  });

  it('produces a different sequence for a different seed', () => {
    expect(sequence(12345, 50)).not.toEqual(sequence(12346, 50));
  });

  it('resumes an interrupted sequence from a saved state', () => {
    // The property the save file depends on: stopping mid-life, serialising
    // state(), and starting again must not change a single later roll.
    const uninterrupted = sequence(99, 20);

    const first = createRng(99);
    const head = Array.from({ length: 8 }, () => first.next());
    const resumed = createRng(first.state());
    const tail = Array.from({ length: 12 }, () => resumed.next());

    expect([...head, ...tail]).toEqual(uninterrupted);
  });

  it('survives a JSON round-trip of its state', () => {
    const rng = createRng(2026);
    rng.next();
    const saved: number = JSON.parse(JSON.stringify({ s: rng.state() })).s;

    expect(Number.isInteger(saved)).toBe(true);
    expect(saved).toBeGreaterThanOrEqual(0);
    expect(createRng(saved).next()).toBe(createRng(rng.state()).next());
  });
});

describe('normalizeSeed', () => {
  it('accepts a clean seed unchanged', () => {
    expect(normalizeSeed(7)).toBe(7);
  });

  it('turns damaged save values into a usable state instead of NaN', () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -Infinity]) {
      expect(normalizeSeed(bad)).toBe(0);
    }
    expect(normalizeSeed(-1)).toBe(4294967295);
    expect(normalizeSeed(3.9)).toBe(3);
  });

  it('never lets a damaged seed produce NaN output', () => {
    const rng = createRng(Number.NaN);
    for (let i = 0; i < 100; i += 1) {
      expect(Number.isNaN(rng.next())).toBe(false);
    }
  });
});

describe('next', () => {
  it('stays inside [0, 1)', () => {
    const rng = createRng(4);
    for (let i = 0; i < 20000; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('spreads roughly evenly across ten buckets', () => {
    const rng = createRng(555);
    const buckets = new Array<number>(10).fill(0);
    const draws = 100000;
    for (let i = 0; i < draws; i += 1) {
      const bucket = Math.floor(rng.next() * 10);
      buckets[bucket] = (buckets[bucket] ?? 0) + 1;
    }
    for (const count of buckets) {
      expect(count).toBeGreaterThan(draws / 10 - draws * 0.01);
      expect(count).toBeLessThan(draws / 10 + draws * 0.01);
    }
  });
});

describe('int', () => {
  it('includes both bounds', () => {
    const rng = createRng(31);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i += 1) seen.add(rng.int(1, 6));
    expect([...seen].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('returns the only possible value when the range is one wide', () => {
    const rng = createRng(31);
    expect(rng.int(5, 5)).toBe(5);
  });

  it('rejects an inverted or non-finite range instead of guessing', () => {
    const rng = createRng(31);
    expect(() => rng.int(6, 1)).toThrow(RangeError);
    expect(() => rng.int(0, Number.NaN)).toThrow(RangeError);
  });
});

describe('chance', () => {
  it('draws exactly one number whatever the probability', () => {
    // Determinism depends on this: a branch that skipped the draw at p = 0
    // would shift every later roll in the life.
    const always = createRng(77);
    always.chance(1);
    const never = createRng(77);
    never.chance(0);
    expect(always.state()).toBe(never.state());
    expect(always.state()).not.toBe(createRng(77).state());
  });

  it('is certain at the extremes', () => {
    const rng = createRng(88);
    for (let i = 0; i < 500; i += 1) {
      expect(rng.chance(1)).toBe(true);
      expect(rng.chance(0)).toBe(false);
    }
  });

  it('lands near the stated probability', () => {
    const rng = createRng(101);
    let hits = 0;
    const draws = 40000;
    for (let i = 0; i < draws; i += 1) if (rng.chance(0.25)) hits += 1;
    expect(hits / draws).toBeGreaterThan(0.24);
    expect(hits / draws).toBeLessThan(0.26);
  });
});

describe('pick', () => {
  it('eventually returns every item', () => {
    const rng = createRng(9);
    const items = ['a', 'b', 'c', 'd'] as const;
    const seen = new Set<string>();
    for (let i = 0; i < 500; i += 1) seen.add(rng.pick(items));
    expect(seen.size).toBe(items.length);
  });

  it('refuses an empty list rather than returning undefined', () => {
    expect(() => createRng(9).pick([])).toThrow(RangeError);
  });
});

describe('weighted', () => {
  const weightOf = (item: { weight: number }): number => item.weight;

  it('selects in proportion to weight', () => {
    const rng = createRng(2024);
    const items = [
      { id: 'common', weight: 70 },
      { id: 'uncommon', weight: 25 },
      { id: 'rare', weight: 5 },
    ];
    const counts: Record<string, number> = { common: 0, uncommon: 0, rare: 0 };
    const draws = 60000;
    for (let i = 0; i < draws; i += 1) {
      const id = rng.weighted(items, weightOf).id;
      counts[id] = (counts[id] ?? 0) + 1;
    }

    expect((counts.common ?? 0) / draws).toBeCloseTo(0.7, 2);
    expect((counts.uncommon ?? 0) / draws).toBeCloseTo(0.25, 2);
    expect((counts.rare ?? 0) / draws).toBeCloseTo(0.05, 2);
  });

  it('never selects an item weighing zero or less', () => {
    const rng = createRng(13);
    const items = [
      { id: 'live', weight: 1 },
      { id: 'off', weight: 0 },
      { id: 'broken', weight: -5 },
      { id: 'invalid', weight: Number.NaN },
    ];
    for (let i = 0; i < 1000; i += 1) {
      expect(rng.weighted(items, weightOf).id).toBe('live');
    }
  });

  it('refuses a list with no positive weight', () => {
    const rng = createRng(13);
    expect(() => rng.weighted([{ weight: 0 }], weightOf)).toThrow(RangeError);
    expect(() => rng.weighted([], weightOf)).toThrow(RangeError);
  });
});
