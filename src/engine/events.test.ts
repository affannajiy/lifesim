import { describe, expect, it } from 'vitest';
import { ALL_EVENTS } from '../content/events';
import { availableChoices, eligibleEvents, isEligible, selectEvents } from './events';
import { advanceYear, resolveChoice } from './game';
import { createRng } from './rng';
import { startLife, withCharacter, withStats } from './testSupport';
import type { Content, GameEvent, GameState } from './types';

/** A minimal informational event, with only the fields a test cares about. */
function info(id: string, extra: Partial<GameEvent> = {}): GameEvent {
  return {
    id,
    weight: 10,
    text: () => `${id} happened.`,
    outcome: () => ({ text: '', tone: 'neutral' }),
    ...extra,
  };
}

/** A minimal blocking event with two options. */
function choiceEvent(id: string, extra: Partial<GameEvent> = {}): GameEvent {
  return {
    id,
    weight: 10,
    text: () => `${id}?`,
    choices: [
      {
        label: 'Yes',
        effect: () => ({ text: 'You said yes.', tone: 'positive', statDeltas: { happiness: 5 } }),
      },
      {
        label: 'No',
        effect: () => ({ text: 'You said no.', tone: 'negative', statDeltas: { happiness: -5 } }),
      },
    ],
    ...extra,
  };
}

const at = (age: number): GameState => withCharacter(startLife(1), { age });

describe('isEligible', () => {
  it('accepts an event with no constraints', () => {
    expect(isEligible(at(30), info('plain'))).toBe(true);
  });

  it('honours the age window at both ends, inclusively', () => {
    const teenage = info('teenage', { minAge: 13, maxAge: 19 });
    expect(isEligible(at(12), teenage)).toBe(false);
    expect(isEligible(at(13), teenage)).toBe(true);
    expect(isEligible(at(19), teenage)).toBe(true);
    expect(isEligible(at(20), teenage)).toBe(false);
  });

  it('runs the content condition', () => {
    const rich = info('rich', { condition: (s) => s.character.money > 100 });
    expect(isEligible(at(30), rich)).toBe(false);
    expect(isEligible(withCharacter(at(30), { money: 500 }), rich)).toBe(true);
  });

  it('retires a once-only event after it has fired', () => {
    const single = info('single', { once: true });
    const state = at(30);
    expect(isEligible(state, single)).toBe(true);
    expect(isEligible({ ...state, firedEventIds: ['single'] }, single)).toBe(false);
  });

  it('lets a repeatable event fire again', () => {
    const repeat = info('repeat');
    expect(isEligible({ ...at(30), firedEventIds: ['repeat'] }, repeat)).toBe(true);
  });

  it('rejects a weight of zero, so an event can be switched off in place', () => {
    expect(isEligible(at(30), info('off', { weight: 0 }))).toBe(false);
  });

  it('rejects a choice event whose options are all unavailable', () => {
    const unaffordable = choiceEvent('unaffordable', {
      choices: [
        {
          label: 'Buy it',
          available: (s) => s.character.money >= 1000,
          effect: () => ({ text: '', tone: 'neutral' }),
        },
      ],
    });
    expect(isEligible(at(30), unaffordable)).toBe(false);
    expect(isEligible(withCharacter(at(30), { money: 2000 }), unaffordable)).toBe(true);
  });

  it('rejects an informational event with no outcome rather than firing nothing', () => {
    const broken: GameEvent = { id: 'broken', weight: 10, text: () => 'x' };
    expect(isEligible(at(30), broken)).toBe(false);
  });
});

describe('availableChoices', () => {
  it('hides an option whose guard fails, and keeps the rest', () => {
    const event = choiceEvent('mixed', {
      choices: [
        { label: 'Always', effect: () => ({ text: '', tone: 'neutral' }) },
        {
          label: 'Only if rich',
          available: (s) => s.character.money > 100,
          effect: () => ({ text: '', tone: 'neutral' }),
        },
      ],
    });
    expect(availableChoices(at(30), event).map((c) => c.label)).toEqual(['Always']);
    expect(availableChoices(withCharacter(at(30), { money: 500 }), event)).toHaveLength(2);
  });

  it('returns nothing for an informational event', () => {
    expect(availableChoices(at(30), info('plain'))).toEqual([]);
  });
});

describe('eligibleEvents', () => {
  it('filters the pool down to what can fire now', () => {
    const pool = [
      info('child', { maxAge: 12 }),
      info('adult', { minAge: 18 }),
      info('any'),
    ];
    expect(eligibleEvents(at(8), pool).map((e) => e.id)).toEqual(['child', 'any']);
    expect(eligibleEvents(at(40), pool).map((e) => e.id)).toEqual(['adult', 'any']);
  });
});

describe('selectEvents', () => {
  it('respects weight', () => {
    const pool = [info('common', { weight: 90 }), info('rare', { weight: 10 })];
    const rng = createRng(4);
    const counts: Record<string, number> = { common: 0, rare: 0 };
    for (let i = 0; i < 20000; i += 1) {
      const id = selectEvents(at(30), pool, rng, 1)[0]?.id ?? '';
      counts[id] = (counts[id] ?? 0) + 1;
    }
    expect((counts.common ?? 0) / 20000).toBeCloseTo(0.9, 1);
  });

  it('never draws the same event twice in one year', () => {
    const pool = [info('a'), info('b'), info('c')];
    const rng = createRng(6);
    for (let i = 0; i < 500; i += 1) {
      const ids = selectEvents(at(30), pool, rng, 3).map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('returns what it can when the pool is smaller than the request', () => {
    expect(selectEvents(at(30), [info('only')], createRng(1), 3)).toHaveLength(1);
  });

  it('returns nothing, rather than throwing, when nothing is eligible', () => {
    expect(selectEvents(at(30), [], createRng(1), 2)).toEqual([]);
    expect(selectEvents(at(2), [info('adult', { minAge: 18 })], createRng(1), 2)).toEqual([]);
  });
});

describe('events in the year tick', () => {
  it('logs an informational event and applies its outcome', () => {
    const content: Content = {
      jobs: [],
      ribbons: [],
      events: [
        info('promotion', {
          outcome: () => ({ text: '', tone: 'positive', statDeltas: { happiness: 10 } }),
        }),
      ],
    };
    const before = withStats(at(30), { happiness: 40 });
    const after = advanceYear(before, content);

    expect(after.log.some((entry) => entry.text === 'promotion happened.')).toBe(true);
    expect(after.character.stats.happiness).toBeGreaterThan(before.character.stats.happiness);
    expect(after.firedEventIds).toContain('promotion');
  });

  it('parks a choice event and stops the year there', () => {
    const content: Content = {
      jobs: [],
      ribbons: [], events: [choiceEvent('offer')] };
    const after = advanceYear(at(30), content);

    expect(after.pendingChoice?.eventId).toBe('offer');
    expect(after.pendingChoice?.text).toBe('offer?');
    // The year is unfinished, so a second call must change nothing.
    expect(advanceYear(after, content)).toBe(after);
  });

  it('resolves a choice, logs both the situation and the answer, and ends the year', () => {
    const content: Content = {
      jobs: [],
      ribbons: [], events: [choiceEvent('offer')] };
    const blocked = advanceYear(withStats(at(30), { happiness: 50 }), content);
    const resolved = resolveChoice(blocked, content, 0);

    expect(resolved.pendingChoice).toBeNull();
    const texts = resolved.log.map((entry) => entry.text);
    expect(texts).toContain('offer?');
    expect(texts).toContain('You said yes.');
  });

  it('applies the option that was actually chosen', () => {
    // Compared against each other rather than against a fixed number: drift and
    // the year's other rolls also move happiness, and the assertion should be
    // about the choice, not about everything else that happened.
    const content: Content = {
      jobs: [],
      ribbons: [], events: [choiceEvent('offer')] };
    const blocked = advanceYear(withStats(at(30), { happiness: 50 }), content);

    const saidYes = resolveChoice(blocked, content, 0);
    const saidNo = resolveChoice(blocked, content, 1);

    expect(saidYes.log.map((e) => e.text)).toContain('You said yes.');
    expect(saidNo.log.map((e) => e.text)).toContain('You said no.');
    expect(
      saidYes.character.stats.happiness - saidNo.character.stats.happiness,
    ).toBe(10);
  });

  it('indexes the visible options, not the raw list', () => {
    const content: Content = {
      jobs: [],
      ribbons: [],
      events: [
        choiceEvent('guarded', {
          choices: [
            {
              label: 'Hidden',
              available: () => false,
              effect: () => ({ text: 'Hidden fired.', tone: 'neutral' }),
            },
            { label: 'Shown', effect: () => ({ text: 'Shown fired.', tone: 'neutral' }) },
          ],
        }),
      ],
    };
    const blocked = advanceYear(at(30), content);
    const resolved = resolveChoice(blocked, content, 0);
    expect(resolved.log.map((e) => e.text)).toContain('Shown fired.');
  });

  it('ignores an out-of-range choice index instead of guessing', () => {
    const content: Content = {
      jobs: [],
      ribbons: [], events: [choiceEvent('offer')] };
    const blocked = advanceYear(at(30), content);
    expect(resolveChoice(blocked, content, 9)).toBe(blocked);
  });

  it('does nothing when no choice is open', () => {
    const state = at(30);
    expect(resolveChoice(state, { events: [], jobs: [], ribbons: [] }, 0)).toBe(state);
  });

  it('recovers when the pending event no longer exists in the content', () => {
    // A save from an older build, opened after the event was renamed away.
    const orphaned: GameState = {
      ...at(30),
      pendingChoice: { eventId: 'deleted-in-a-later-version', text: 'Well?' },
    };
    const recovered = resolveChoice(orphaned, { events: [], jobs: [], ribbons: [] }, 0);

    expect(recovered.pendingChoice).toBeNull();
    expect(recovered.character.alive).toBe(true);
  });

  it('remembers a choice event before the answer, so a reload cannot re-roll it', () => {
    const content: Content = {
      jobs: [],
      ribbons: [], events: [choiceEvent('offer', { once: true })] };
    const blocked = advanceYear(at(30), content);
    expect(blocked.firedEventIds).toContain('offer');
  });

  it('never opens a second modal in the same year', () => {
    const content: Content = {
      jobs: [],
      ribbons: [],
      events: [choiceEvent('one'), choiceEvent('two'), choiceEvent('three')],
    };
    for (let seed = 1; seed <= 50; seed += 1) {
      const after = advanceYear(withCharacter(startLife(seed), { age: 30 }), content);
      expect(after.pendingChoice).not.toBeUndefined();
      const modals = after.log.filter((entry) => entry.text.endsWith('?'));
      expect(modals.length).toBeLessThanOrEqual(1);
    }
  });
});

describe('the shipped content', () => {
  it('has no duplicate ids', () => {
    const ids = ALL_EVENTS.map((event) => event.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every event a positive weight and a sane age window', () => {
    for (const event of ALL_EVENTS) {
      expect(event.weight).toBeGreaterThan(0);
      if (event.minAge !== undefined && event.maxAge !== undefined) {
        expect(event.minAge).toBeLessThanOrEqual(event.maxAge);
      }
    }
  });

  it('gives every event either choices or an outcome', () => {
    for (const event of ALL_EVENTS) {
      expect(Boolean(event.choices) || Boolean(event.outcome)).toBe(true);
    }
  });

  it('writes every line as a whole sentence', () => {
    for (const event of ALL_EVENTS) {
      const text = event.text(at(30));
      expect(text.length).toBeGreaterThan(0);
      expect(text[0]).toBe(text[0]?.toUpperCase());
      expect(/[.?!]$/.test(text)).toBe(true);
    }
  });

  it('covers every age from birth to the far end of a long life', () => {
    for (let age = 0; age <= 100; age += 1) {
      const state = withCharacter(startLife(1), { age });
      expect(eligibleEvents(state, ALL_EVENTS).length).toBeGreaterThan(0);
    }
  });
});

describe('a year cannot invalidate its own events', () => {
  /**
   * Both cases below are real bugs found by playing lives headlessly, not
   * hypotheticals. A test each, so neither can come back quietly.
   */

  it('does not fire an event whose condition an earlier event has broken', () => {
    const content: Content = {
      jobs: [],
      ribbons: [],
      events: [
        info('spends-the-money', {
          weight: 1000,
          outcome: () => ({ text: '', tone: 'neutral', moneyDelta: -1000 }),
        }),
        info('needs-the-money', {
          weight: 1000,
          condition: (s) => s.character.money >= 500,
          outcome: () => ({ text: 'Spent it twice.', tone: 'neutral' }),
        }),
      ],
    };

    for (let seed = 1; seed <= 60; seed += 1) {
      const rich = withCharacter(withCharacter(startLife(seed), { age: 30 }), { money: 900 });
      const after = advanceYear(rich, content);
      const texts = after.log.map((entry) => entry.text);
      if (texts.includes('spends-the-money happened.')) {
        expect(texts).not.toContain('Spent it twice.');
      }
    }
  });

  it('fires nothing after the modal is parked', () => {
    // The failure this prevents: a question about a friend, parked in a year
    // where a later line in the same year had already buried them.
    const content: Content = {
      jobs: [],
      ribbons: [],
      events: [
        choiceEvent('the-question', { weight: 1000 }),
        info('changes-everything', { weight: 1000 }),
      ],
    };

    for (let seed = 1; seed <= 60; seed += 1) {
      const state = withCharacter(startLife(seed), { age: 30 });
      const after = advanceYear(state, content);
      if (after.pendingChoice === null) continue;

      // Everything informational is already in the log, and the question is
      // the last thing that happened.
      const texts = after.log.map((entry) => entry.text);
      expect(texts).not.toContain('the-question?');
      const informational = texts.lastIndexOf('changes-everything happened.');
      expect(informational).toBe(informational === -1 ? -1 : texts.length - 1);
    }
  });
});
