import { describe, expect, it } from 'vitest';
import { MAX_AGE } from './constants';
import { annualDeathRisk, rollDeath } from './death';
import { createRng } from './rng';
import { healthCeiling } from './stats';
import { startLife, withCharacter, withStats } from './testSupport';

describe('annualDeathRisk', () => {
  it('is negligible in youth', () => {
    expect(annualDeathRisk(10, 80)).toBeLessThan(0.005);
    expect(annualDeathRisk(25, 80)).toBeLessThan(0.005);
  });

  it('never falls as age rises, for a character in typical shape for their age', () => {
    // Measured at the age-typical health line, which is what the curve is
    // calibrated against. Holding health fixed instead would compare a
    // twenty-year-old in poor shape with a ninety-year-old in excellent shape,
    // and those two are not the same question.
    let previous = 0;
    for (let age = 0; age <= MAX_AGE; age += 1) {
      const risk = annualDeathRisk(age, healthCeiling(age));
      expect(risk).toBeGreaterThanOrEqual(previous);
      previous = risk;
    }
  });

  it('rises decade on decade from forty, at a fixed level of health', () => {
    // From forty the age term grows faster than the health term can offset.
    // Below it the model says something different on purpose: health is read
    // against the age-typical line, so a thirty-year-old at 60 health is in
    // better relative shape than a twenty-year-old at 60, and safer for it.
    for (let age = 40; age <= 100; age += 10) {
      expect(annualDeathRisk(age + 10, 60)).toBeGreaterThan(annualDeathRisk(age, 60));
    }
  });

  it('lands near real mortality for somebody in typical shape', () => {
    // The calibration this whole file exists to hit: roughly 6% at eighty,
    // 17% at ninety, 40% at a hundred.
    expect(annualDeathRisk(80, healthCeiling(80))).toBeGreaterThan(0.04);
    expect(annualDeathRisk(80, healthCeiling(80))).toBeLessThan(0.1);
    expect(annualDeathRisk(90, healthCeiling(90))).toBeGreaterThan(0.13);
    expect(annualDeathRisk(90, healthCeiling(90))).toBeLessThan(0.26);
    expect(annualDeathRisk(100, healthCeiling(100))).toBeGreaterThan(0.28);
  });

  it('bends upward past seventy rather than merely rising', () => {
    const sixties = annualDeathRisk(69, 70) - annualDeathRisk(65, 70);
    const nineties = annualDeathRisk(94, 70) - annualDeathRisk(90, 70);
    expect(nineties).toBeGreaterThan(sixties * 4);
  });

  it('raises the risk for poor health and lowers it for robust health', () => {
    const frail = annualDeathRisk(60, 5);
    const average = annualDeathRisk(60, healthCeiling(60));
    const robust = annualDeathRisk(60, 95);
    expect(frail).toBeGreaterThan(average);
    expect(robust).toBeLessThan(average);
  });

  it('does not punish old age twice for the health that comes with it', () => {
    // An eighty-year-old in ordinary shape for eighty should not be treated as
    // a frail thirty-year-old would be.
    const typicalAt80 = annualDeathRisk(80, healthCeiling(80));
    const frailAt80 = annualDeathRisk(80, healthCeiling(80) - 40);
    expect(frailAt80).toBeGreaterThan(typicalAt80 * 1.5);
  });

  it('stays a probability, and becomes certain only at the hard cap', () => {
    for (let age = 0; age < MAX_AGE; age += 1) {
      const risk = annualDeathRisk(age, 1);
      expect(risk).toBeGreaterThanOrEqual(0);
      expect(risk).toBeLessThanOrEqual(0.98);
    }
    expect(annualDeathRisk(MAX_AGE, 100)).toBe(1);
    expect(annualDeathRisk(MAX_AGE + 5, 100)).toBe(1);
  });
});

describe('rollDeath', () => {
  it('kills outright when health reaches zero', () => {
    const state = withStats(withCharacter(startLife(), { age: 30 }), { health: 0 });
    expect(rollDeath(state.character, createRng(1))).toBe('declining health');
  });

  it('spends no roll on a death that is already certain', () => {
    const state = withStats(startLife(), { health: 0 });
    const rng = createRng(1);
    rollDeath(state.character, rng);
    expect(rng.state()).toBe(createRng(1).state());
  });

  it('spends exactly one roll otherwise', () => {
    const state = withStats(withCharacter(startLife(), { age: 30 }), { health: 80 });
    const rng = createRng(1);
    rollDeath(state.character, rng);
    const reference = createRng(1);
    reference.next();
    expect(rng.state()).toBe(reference.state());
  });

  it('rarely takes a healthy young adult', () => {
    const state = withStats(withCharacter(startLife(), { age: 25 }), { health: 90 });
    const rng = createRng(7);
    let deaths = 0;
    for (let i = 0; i < 2000; i += 1) {
      if (rollDeath(state.character, rng) !== null) deaths += 1;
    }
    expect(deaths).toBeLessThan(20);
  });

  it('takes a frail centenarian more often than not', () => {
    const state = withStats(withCharacter(startLife(), { age: 105 }), { health: 20 });
    const rng = createRng(7);
    let deaths = 0;
    for (let i = 0; i < 400; i += 1) {
      if (rollDeath(state.character, rng) !== null) deaths += 1;
    }
    expect(deaths / 400).toBeGreaterThan(0.5);
  });

  it('is certain at the hard age cap, whatever the health', () => {
    const state = withStats(withCharacter(startLife(), { age: MAX_AGE }), { health: 100 });
    expect(rollDeath(state.character, createRng(7))).not.toBeNull();
  });

  it('gives an age-appropriate cause', () => {
    const at = (age: number): string | null => {
      const state = withStats(withCharacter(startLife(), { age }), { health: 50 });
      // Force the roll to succeed by using a generator seeded to a low draw.
      let rng = createRng(1);
      for (let i = 0; i < 5000; i += 1) {
        const cause = rollDeath(state.character, rng);
        if (cause !== null) return cause;
        rng = createRng(rng.state());
      }
      return null;
    };

    expect(at(90)).toBe('old age');
    expect(at(65)).toBe('a sudden heart attack');
    expect(at(45)).toBe('an illness that went unnoticed too long');
    expect(at(20)).toBe('a sudden illness');
  });
});
