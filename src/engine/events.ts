/**
 * Event eligibility and selection.
 *
 * The one rule this file exists to enforce: **no engine code may name a piece
 * of content**. Nothing below refers to an event id, a job title, or a specific
 * situation. Events arrive as an array, get filtered against the state, and one
 * is drawn by weight. Adding an event to the game is therefore adding an object
 * to an array in `src/content/events`, and nothing else.
 */

import type { Choice, GameEvent, GameState, RNG } from './types';

/** Chance of a second event in the same year. One draw, always spent. */
const SECOND_EVENT_CHANCE = 0.45;

/**
 * The choices a player may actually take right now.
 *
 * A choice with no `available` guard is always offered. One that fails its
 * guard is not shown at all rather than shown disabled: a greyed-out row the
 * player cannot act on is noise, and the reason is usually obvious from the
 * state (no money, no job).
 */
export function availableChoices(
  state: GameState,
  event: GameEvent,
): readonly Choice[] {
  if (!event.choices) return [];
  return event.choices.filter((choice) => choice.available?.(state) ?? true);
}

/**
 * Can this event fire, in this state, right now?
 *
 * Order matters for cost, not for correctness: the cheap numeric tests run
 * before `condition`, which is arbitrary content code.
 */
export function isEligible(state: GameState, event: GameEvent): boolean {
  const { age } = state.character;

  if (event.minAge !== undefined && age < event.minAge) return false;
  if (event.maxAge !== undefined && age > event.maxAge) return false;
  if (event.weight <= 0) return false;
  if (event.once === true && state.firedEventIds.includes(event.id)) return false;
  if (state.recentEventIds.includes(event.id)) return false;
  if (event.condition && !event.condition(state)) return false;

  // A choice event with nothing left to choose would open a modal the player
  // cannot close, so it is not eligible.
  if (event.choices && availableChoices(state, event).length === 0) return false;

  // An informational event with no outcome would produce nothing. That is a
  // content bug; skipping it keeps the year running rather than throwing.
  if (!event.choices && !event.outcome) return false;

  return true;
}

/** Every event that could fire this year, in content order. */
export function eligibleEvents(
  state: GameState,
  events: readonly GameEvent[],
): readonly GameEvent[] {
  return events.filter((event) => isEligible(state, event));
}

/** How many events this year gets. Always spends exactly one draw. */
export function yearEventCount(rng: RNG): number {
  return rng.chance(SECOND_EVENT_CHANCE) ? 2 : 1;
}

/**
 * Draw up to `count` distinct events, weighted.
 *
 * Without replacement, because the same thing happening twice in one year reads
 * as a bug even when the weights allow it. Returns fewer than `count` — or
 * nothing at all — when the pool runs out, which is normal at ages the content
 * barely covers.
 */
export function selectEvents(
  state: GameState,
  events: readonly GameEvent[],
  rng: RNG,
  count: number,
): readonly GameEvent[] {
  let pool = eligibleEvents(state, events);
  const chosen: GameEvent[] = [];

  for (let i = 0; i < count && pool.length > 0; i += 1) {
    const event = rng.weighted(pool, (candidate) => candidate.weight);
    chosen.push(event);
    pool = pool.filter((candidate) => candidate.id !== event.id);
  }

  return chosen;
}
