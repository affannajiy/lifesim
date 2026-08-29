/**
 * Fixtures shared by the engine tests.
 *
 * Not a test file itself — Vitest only collects `*.test.ts`. It lives beside
 * the engine rather than in a test folder so the fixtures stay in step with the
 * types they mirror.
 */

import { newGame } from './game';
import type { Content, GameState, NamePool } from './types';

/**
 * A world with no events at all, for testing the tick itself. Drift and
 * mortality are then the only things moving, which makes an assertion about
 * either of them unambiguous.
 */
export const NO_EVENTS: Content = { events: [], jobs: [], ribbons: [] };

/**
 * A pool of exactly one name per slot, so a test can assert on the name without
 * depending on which entry the generator happened to land on.
 */
export const TEST_NAMES: NamePool = {
  male: ['Alan'],
  female: ['Beth'],
  surnames: ['Cole'],
};

export const TEST_COUNTRY = 'Testland';

/** A newborn on a known seed. */
export function startLife(seed = 1, startYear = 2000): GameState {
  return {
    ...newGame({ seed, startYear, names: TEST_NAMES, country: TEST_COUNTRY }),
  };
}

/** Copy a life with the character edited, for setting up a specific situation. */
export function withCharacter(
  state: GameState,
  patch: Partial<GameState['character']>,
): GameState {
  return { ...state, character: { ...state.character, ...patch } };
}

/** Copy a life with the four stats edited. */
export function withStats(
  state: GameState,
  patch: Partial<GameState['character']['stats']>,
): GameState {
  return withCharacter(state, {
    stats: { ...state.character.stats, ...patch },
  });
}
