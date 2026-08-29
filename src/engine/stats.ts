/**
 * Stat arithmetic and the yearly drift.
 *
 * Drift is the background weather of a life: the slow change that happens
 * whether or not anything eventful occurs. Events sit on top of it.
 */

import {
  HAPPINESS_BASELINE,
  HAPPINESS_REVERSION,
  HEALTH_CEILING_DECLINE,
  HEALTH_CEILING_FLOOR,
  HEALTH_CEILING_PEAK,
  HEALTH_CEILING_PEAK_AGE,
  HEALTH_RECOVERY,
  HEALTH_RECOVERY_FLOOR,
  STAT_MAX,
  STAT_MIN,
} from './constants';
import type { RNG, StatDeltas, Stats } from './types';

/**
 * Clamp to the closed 0..100 scale and round.
 *
 * Named for the scale rather than for stats, because relationship closeness
 * uses the same one. A score is never fractional and never leaves the range.
 */
export function clampScore(value: number): number {
  // NaN has no position on the scale, so it becomes the floor. An infinity
  // does have one, and falls out of the clamp below without a special case.
  if (Number.isNaN(value)) return STAT_MIN;
  return Math.min(STAT_MAX, Math.max(STAT_MIN, Math.round(value)));
}

/** Apply a set of deltas, clamping each result. Returns a new object. */
export function applyStatDeltas(stats: Stats, deltas: StatDeltas): Stats {
  return {
    health: clampScore(stats.health + (deltas.health ?? 0)),
    happiness: clampScore(stats.happiness + (deltas.happiness ?? 0)),
    smarts: clampScore(stats.smarts + (deltas.smarts ?? 0)),
    looks: clampScore(stats.looks + (deltas.looks ?? 0)),
  };
}

/** Inclusive `[min, max]` bounds for one stat's yearly change. */
type Range = readonly [min: number, max: number];

interface DriftBand {
  /** Applies up to and including this age. */
  readonly maxAge: number;
  readonly health: Range;
  readonly smarts: Range;
  readonly looks: Range;
}

/**
 * The shape of a life in four columns.
 *
 * Health holds flat through childhood, erodes gently from 30, and falls faster
 * after 50 and again after 70. Smarts grow while there is schooling to absorb.
 * Looks peak in the twenties. Happiness is absent because it is not a band: it
 * reverts to a baseline instead.
 *
 * The health column is deliberately gentler than a first guess suggests. Two
 * systems already end a life — an empty health bar and the mortality curve —
 * and an early version of these numbers let the bar win every time, so nobody
 * lived past seventy-four and half the late-life content was unreachable.
 * Attrition sets the odds; the curve decides the year.
 */
const DRIFT_BANDS: readonly DriftBand[] = [
  { maxAge: 12, health: [0, 2], smarts: [1, 3], looks: [0, 1] },
  { maxAge: 17, health: [0, 1], smarts: [1, 3], looks: [0, 2] },
  { maxAge: 29, health: [-1, 1], smarts: [0, 1], looks: [-1, 1] },
  { maxAge: 49, health: [-1, 0], smarts: [0, 1], looks: [-2, 0] },
  { maxAge: 69, health: [-2, 0], smarts: [-1, 0], looks: [-3, 0] },
  { maxAge: Number.POSITIVE_INFINITY, health: [-3, 0], smarts: [-2, 0], looks: [-3, 0] },
];

/**
 * The health a body of this age tends back towards.
 *
 * Flat until the mid-twenties, then a straight decline. It is a target, not a
 * cap: a character can be healthier than their age suggests and stay there.
 */
export function healthCeiling(age: number): number {
  const decline = Math.max(0, age - HEALTH_CEILING_PEAK_AGE) * HEALTH_CEILING_DECLINE;
  return Math.max(HEALTH_CEILING_FLOOR, HEALTH_CEILING_PEAK - decline);
}

function bandFor(age: number): DriftBand {
  for (const band of DRIFT_BANDS) {
    if (age <= band.maxAge) return band;
  }
  // The last band is unbounded, so this is unreachable; the fallback exists to
  // satisfy the type rather than to handle a real case.
  return DRIFT_BANDS[DRIFT_BANDS.length - 1] as DriftBand;
}

/**
 * One year of drift.
 *
 * Draws exactly four numbers, in a fixed order, regardless of age. The count
 * must not depend on a branch: a year that consumed a different number of rolls
 * would desynchronise every later year in the life.
 */
export function driftStats(stats: Stats, age: number, rng: RNG): StatDeltas {
  const band = bandFor(age);

  const health = rng.int(band.health[0], band.health[1]);
  const happinessNoise = rng.int(-3, 3);
  const smarts = rng.int(band.smarts[0], band.smarts[1]);
  const looks = rng.int(band.looks[0], band.looks[1]);

  const reversion = Math.round(
    (HAPPINESS_BASELINE - stats.happiness) * HAPPINESS_REVERSION,
  );

  // Recovery is one-directional, and it gives out. Being above the line for
  // your age is an achievement the simulation must not take back; being a
  // little below it is an injury the body works on; being far below it is a
  // body that has stopped working on anything.
  const ceiling = healthCeiling(age);
  const recovering = stats.health >= HEALTH_RECOVERY_FLOOR && stats.health < ceiling;
  const recovery = recovering ? Math.round((ceiling - stats.health) * HEALTH_RECOVERY) : 0;

  return {
    health: health + recovery,
    happiness: reversion + happinessNoise,
    smarts,
    looks,
  };
}
