import { describe, expect, it } from 'vitest';
import { HAPPINESS_BASELINE, STAT_MAX, STAT_MIN } from './constants';
import { createRng } from './rng';
import { applyStatDeltas, clampScore, driftStats } from './stats';
import type { Stats } from './types';

const EVEN: Stats = { health: 50, happiness: 50, smarts: 50, looks: 50 };

describe('clampScore', () => {
  it('leaves an in-range value alone', () => {
    expect(clampScore(37)).toBe(37);
  });

  it('holds the ends of the scale', () => {
    expect(clampScore(-40)).toBe(STAT_MIN);
    expect(clampScore(140)).toBe(STAT_MAX);
    expect(clampScore(STAT_MIN)).toBe(STAT_MIN);
    expect(clampScore(STAT_MAX)).toBe(STAT_MAX);
  });

  it('rounds, because a stat is never fractional', () => {
    expect(clampScore(12.4)).toBe(12);
    expect(clampScore(12.5)).toBe(13);
  });

  it('turns a damaged value into the floor rather than spreading NaN', () => {
    expect(clampScore(Number.NaN)).toBe(STAT_MIN);
    expect(clampScore(Number.POSITIVE_INFINITY)).toBe(STAT_MAX);
  });
});

describe('applyStatDeltas', () => {
  it('adds each delta', () => {
    expect(applyStatDeltas(EVEN, { health: 10, looks: -20 })).toEqual({
      health: 60,
      happiness: 50,
      smarts: 50,
      looks: 30,
    });
  });

  it('leaves stats the deltas do not mention', () => {
    expect(applyStatDeltas(EVEN, {})).toEqual(EVEN);
  });

  it('clamps at both ends instead of overflowing', () => {
    const extreme = applyStatDeltas(EVEN, {
      health: 500,
      happiness: -500,
      smarts: 50,
      looks: -50,
    });
    expect(extreme).toEqual({
      health: 100,
      happiness: 0,
      smarts: 100,
      looks: 0,
    });
  });

  it('does not modify the stats it was given', () => {
    const before = { ...EVEN };
    applyStatDeltas(EVEN, { health: -10 });
    expect(EVEN).toEqual(before);
  });
});

describe('driftStats', () => {
  it('consumes the same number of draws at every age', () => {
    // If drift spent a different number of rolls depending on age, one
    // long-lived character would desynchronise from another on the same seed.
    const child = createRng(500);
    driftStats(EVEN, 6, child);
    const elder = createRng(500);
    driftStats(EVEN, 88, elder);
    expect(child.state()).toBe(elder.state());
  });

  it('grows smarts and holds health through childhood', () => {
    const rng = createRng(21);
    let health = 0;
    let smarts = 0;
    for (let i = 0; i < 200; i += 1) {
      const drift = driftStats(EVEN, 8, rng);
      health += drift.health ?? 0;
      smarts += drift.smarts ?? 0;
    }
    expect(smarts).toBeGreaterThan(0);
    expect(health).toBeGreaterThanOrEqual(0);
  });

  it('erodes health after fifty and faster after seventy', () => {
    const total = (age: number): number => {
      const rng = createRng(64);
      let sum = 0;
      for (let i = 0; i < 300; i += 1) sum += driftStats(EVEN, age, rng).health ?? 0;
      return sum;
    };

    const middle = total(40);
    const older = total(60);
    const oldest = total(80);

    expect(older).toBeLessThan(middle);
    expect(oldest).toBeLessThan(older);
  });

  it('pulls happiness back towards the baseline from either side', () => {
    const rng = createRng(3);
    const miserable = driftStats({ ...EVEN, happiness: 0 }, 30, rng);
    const elated = driftStats({ ...EVEN, happiness: 100 }, 30, rng);

    // The random component is at most +/-3, and the reversion term at these
    // extremes is well outside it, so the direction is not a coin flip.
    expect(miserable.happiness ?? 0).toBeGreaterThan(0);
    expect(elated.happiness ?? 0).toBeLessThan(0);
  });

  it('barely moves happiness that already sits at the baseline', () => {
    const rng = createRng(3);
    const drift = driftStats({ ...EVEN, happiness: HAPPINESS_BASELINE }, 30, rng);
    expect(Math.abs(drift.happiness ?? 0)).toBeLessThanOrEqual(3);
  });
});
