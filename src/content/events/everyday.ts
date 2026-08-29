/**
 * Quiet years.
 *
 * These exist for a structural reason as much as a tonal one. Pressing Age must
 * always produce a visible answer, so the pool of eligible events must never be
 * empty — not at three years old, not at ninety-eight. These carry no age
 * bounds and are never `once`, so there is always something to draw.
 *
 * Weights are low. They are the floor of the pool, not the middle of it.
 */

import type { GameEvent } from '../../engine/types';

export const EVERYDAY_EVENTS: readonly GameEvent[] = [
  {
    id: 'quiet-year',
    weight: 7,
    text: () => 'The year went by without much to report.',
    outcome: () => ({ text: '', tone: 'neutral' }),
  },
  {
    id: 'good-sleep',
    weight: 6,
    text: () => 'You slept well for most of the year, which turned out to matter.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { health: 1, happiness: 1 } }),
  },
  {
    id: 'long-winter',
    weight: 6,
    text: () => 'It was a long winter, and it took something out of everyone.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { happiness: -2 } }),
  },
  {
    id: 'weeks-run-together',
    weight: 6,
    text: () => 'One week ran into the next, and by December you could not account for October.',
    outcome: () => ({ text: '', tone: 'neutral' }),
  },
  {
    id: 'small-routine',
    weight: 6,
    text: () => 'You settled into a routine and found you rather liked it.',
    outcome: () => ({ text: '', tone: 'positive', statDeltas: { happiness: 2 } }),
  },
  {
    id: 'restless-year',
    weight: 5,
    text: () => 'You spent the year with the feeling that something ought to be happening.',
    outcome: () => ({ text: '', tone: 'negative', statDeltas: { happiness: -1 } }),
  },
];
