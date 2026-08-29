/**
 * Mortality.
 *
 * Three ways to die, and they are deliberately separate:
 *
 * 1. Health reaches zero. Certain, immediate, and the player can see it coming
 *    on the health bar — a death by attrition should never feel arbitrary.
 * 2. The annual risk roll. Negligible while young, rising steeply past 70.
 * 3. An event, through `EventOutcome.death`. Rare, and content owns the cause.
 *
 * Only the first two live here. The third is applied wherever outcomes are.
 *
 * **How the curve was set.** The base risk below is calibrated so that a
 * character in typical health *for their age* faces roughly the real annual
 * mortality of a developed country: about 6% at eighty, 17% at ninety, 40% at a
 * hundred. Health then moves that figure up or down. The first version of this
 * file multiplied an age curve by an absolute health score, which punished old
 * age twice — health falls with age by design — and the result was a game where
 * nobody lived past seventy-four.
 */

import { MAX_AGE } from './constants';
import { healthCeiling } from './stats';
import type { Character, RNG } from './types';

/**
 * Childhood is not risk-free, but it is close to it. A life that ends at four
 * because the player pressed a button four times is a story nobody wanted, so
 * the floor before adulthood is a tenth of the adult one.
 */
const CHILD_RISK = 0.0001;
const CHILD_RISK_MAX_AGE = 17;

/** Adulthood, before the curve starts to bend. */
const RISK_FLOOR = 0.001;

const MIDLIFE_START = 40;
const MIDLIFE_SLOPE = 0.0004;

const LATE_START = 60;
const LATE_BASE = 0.009;
const LATE_SLOPE = 0.0021;

const OLD_START = 70;
const OLD_BASE = 0.03;
const OLD_SLOPE = 0.001;
/** The quadratic term is what makes the curve bend rather than merely rise. */
const OLD_ACCELERATION = 0.00035;

/** Even at the far end of the curve a year is never quite a certainty. */
const RISK_CEILING = 0.98;

/**
 * How much health moves the risk, per point away from the age-typical line.
 *
 * Continuous rather than banded, so the curve has no step in it: a stepped
 * multiplier plus a falling health ceiling makes risk go *down* in the year the
 * character crosses a threshold, which is absurd and hard to spot.
 */
const HEALTH_WEIGHT = 0.02;
const HEALTH_FACTOR_MIN = 0.7;
const HEALTH_FACTOR_MAX = 2.5;

/**
 * Risk before health, for a character at the age-typical health line.
 *
 * Continuous across every band edge. A jump here would let a character be safer
 * on their seventieth birthday than the day before it.
 */
function baseRisk(age: number): number {
  if (age <= CHILD_RISK_MAX_AGE) return CHILD_RISK;
  if (age < MIDLIFE_START) return RISK_FLOOR;
  if (age < LATE_START) {
    return RISK_FLOOR + (age - (MIDLIFE_START - 1)) * MIDLIFE_SLOPE;
  }
  if (age < OLD_START) {
    return LATE_BASE + (age - (LATE_START - 1)) * LATE_SLOPE;
  }
  const years = age - (OLD_START - 1);
  return OLD_BASE + years * OLD_SLOPE + years * years * OLD_ACCELERATION;
}

/**
 * Health as a multiplier, measured against what is normal for the age.
 *
 * Being fitter than your years discounts the risk; being frailer raises it. A
 * ninety-year-old in ordinary shape for ninety is not penalised for it.
 */
function healthFactor(age: number, health: number): number {
  const gap = healthCeiling(age) - health;
  return Math.min(HEALTH_FACTOR_MAX, Math.max(HEALTH_FACTOR_MIN, 1 + gap * HEALTH_WEIGHT));
}

/**
 * The chance of dying of natural causes during the coming year, 0..1.
 *
 * Exported because it is worth testing directly: the shape of this curve is the
 * single number that decides how long a typical life runs.
 */
export function annualDeathRisk(age: number, health: number): number {
  if (age >= MAX_AGE) return 1;
  const risk = baseRisk(age) * healthFactor(age, health);
  return Math.min(RISK_CEILING, Math.max(0, risk));
}

/**
 * A plausible cause for a death that the simulation, not an event, decided on.
 *
 * Kept factual and short. Event-driven deaths carry their own cause text, which
 * is content and lives in `src/content`.
 */
function naturalCause(age: number): string {
  if (age >= 80) return 'old age';
  if (age >= 60) return 'a sudden heart attack';
  if (age >= 40) return 'an illness that went unnoticed too long';
  return 'a sudden illness';
}

/**
 * Decide whether the character dies this year.
 *
 * Always draws exactly one number so the roll cannot shift the rest of the
 * life, except where health has already reached zero and no roll is needed —
 * and in that case the life is over, so there is no rest of it to shift.
 *
 * @returns The cause of death, or `null` to live another year.
 */
export function rollDeath(character: Character, rng: RNG): string | null {
  if (character.stats.health <= 0) {
    return 'declining health';
  }
  const died = rng.chance(annualDeathRisk(character.age, character.stats.health));
  return died ? naturalCause(character.age) : null;
}
