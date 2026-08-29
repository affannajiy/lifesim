/**
 * Where randomness enters the program.
 *
 * The engine is deterministic by rule: no `Math.random()`, no clock. Starting a
 * life is the one moment that genuinely needs an unpredictable number, so it
 * happens here, at the boundary, and the result is written into the save as a
 * plain seed the player can read and re-use.
 */

/** Largest value a 32-bit seed can hold, matching the generator's state space. */
const SEED_LIMIT = 4294967296;

/**
 * A fresh seed.
 *
 * `crypto.getRandomValues` is the right source and is available in every
 * browser this project targets. The fallback covers a non-browser context —
 * a server render, an old test runner — where the quality of the number does
 * not matter, only that a life can start.
 */
export function createSeed(): number {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buffer);
    return buffer[0] ?? 1;
  }
  return Math.floor(Date.now() % SEED_LIMIT);
}

/**
 * Turn something a player typed into a seed.
 *
 * Digits are taken at face value so a seed shown in the interface can be typed
 * back in and reproduce the same life. Anything else is hashed (FNV-1a), so
 * "my first attempt" is also a perfectly good seed.
 */
export function seedFromInput(input: string): number {
  const trimmed = input.trim();
  if (trimmed === '') return createSeed();

  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed);
    if (Number.isSafeInteger(numeric)) return numeric % SEED_LIMIT;
  }

  let hash = 2166136261;
  for (let i = 0; i < trimmed.length; i += 1) {
    hash ^= trimmed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
