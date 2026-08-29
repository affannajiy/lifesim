/**
 * Seeded pseudo-random number generator (mulberry32).
 *
 * Why a custom PRNG at all: a life must be reproducible. The seed and the
 * generator's current state both live in the save file, so loading a save and
 * replaying the same choices produces the same life, and a bug report can carry
 * a seed instead of a description.
 *
 * mulberry32 is chosen over xorshift128 for one reason that matters here: its
 * entire state is a single 32-bit integer, so it survives a JSON round-trip
 * with no encoding of its own.
 *
 * `Math.random()` must never appear in `src/engine` or `src/content`. Creating
 * the initial seed is the one genuinely non-deterministic act in the game, and
 * it happens outside the engine, at the edge that starts a new life.
 */

import type { RNG } from './types';

/** 2^32. mulberry32 emits a 32-bit unsigned integer; this maps it to [0, 1). */
const UINT32_RANGE = 4294967296;

/**
 * Coerce any finite number into the generator's state space.
 *
 * A save file is untrusted input, so a state read back from disk may be a
 * float, a negative number, or NaN. Every one of those becomes a usable 32-bit
 * seed instead of a generator that silently emits NaN forever.
 */
export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  return Math.trunc(seed) >>> 0;
}

/**
 * Build a generator.
 *
 * @param seed Either a fresh seed or a `state()` value read back from a save.
 *   Both are the same thing: mulberry32 has no setup phase.
 */
export function createRng(seed: number): RNG {
  // The one piece of mutable state in the engine, deliberately closed over so
  // nothing outside can reach in and desynchronise it from the save file.
  let state = normalizeSeed(seed);

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };

  const rng: RNG = {
    next,

    int(min: number, max: number): number {
      if (!Number.isFinite(min) || !Number.isFinite(max)) {
        throw new RangeError(`rng.int needs finite bounds, got ${min}..${max}`);
      }
      const lo = Math.ceil(min);
      const hi = Math.floor(max);
      if (hi < lo) {
        throw new RangeError(`rng.int needs min <= max, got ${min}..${max}`);
      }
      return lo + Math.floor(next() * (hi - lo + 1));
    },

    /**
     * Always draws exactly one number, even when the probability makes the
     * answer a foregone conclusion. A branch that sometimes skips a draw would
     * shift every later roll and break replay.
     */
    chance(p: number): boolean {
      return next() < p;
    },

    pick<T>(items: readonly T[]): T {
      if (items.length === 0) {
        throw new RangeError('rng.pick needs a non-empty list');
      }
      const index = Math.floor(next() * items.length);
      // Index is in range by construction; the check satisfies
      // noUncheckedIndexedAccess and guards a float edge case at exactly 1.
      const item = items[index] ?? items[items.length - 1];
      return item as T;
    },

    weighted<T>(items: readonly T[], weightOf: (item: T) => number): T {
      let total = 0;
      for (const item of items) {
        const weight = weightOf(item);
        if (Number.isFinite(weight) && weight > 0) total += weight;
      }
      if (total <= 0) {
        throw new RangeError('rng.weighted needs at least one positive weight');
      }

      let roll = next() * total;
      let last: T | undefined;
      for (const item of items) {
        const weight = weightOf(item);
        if (!Number.isFinite(weight) || weight <= 0) continue;
        last = item;
        roll -= weight;
        if (roll < 0) return item;
      }
      // Only reachable through floating-point drift on the final item.
      return last as T;
    },

    state(): number {
      return state;
    },
  };

  return rng;
}
