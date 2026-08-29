/**
 * Every event in the game, in one array.
 *
 * The engine receives this list and never reaches for a member of it by name.
 * Adding an event means adding an object to one of the files below; adding a
 * file means adding one line here.
 *
 * The split is by *when in a life* an event belongs, except for three files
 * that are grouped by subject because they span decades: `education`, `work`,
 * and `people`. `everyday` is the floor of the pool — see the note in that file.
 */

import type { GameEvent } from '../../engine/types';
import { ADULT_EVENTS } from './adulthood';
import { CHILDHOOD_EVENTS } from './childhood';
import { EDUCATION_EVENTS } from './education';
import { EVERYDAY_EVENTS } from './everyday';
import { OLD_AGE_EVENTS } from './oldAge';
import { PEOPLE_EVENTS } from './people';
import { TEEN_EVENTS } from './teens';
import { WORK_EVENTS } from './work';

export const ALL_EVENTS: readonly GameEvent[] = [
  ...EVERYDAY_EVENTS,
  ...CHILDHOOD_EVENTS,
  ...TEEN_EVENTS,
  ...ADULT_EVENTS,
  ...OLD_AGE_EVENTS,
  ...EDUCATION_EVENTS,
  ...WORK_EVENTS,
  ...PEOPLE_EVENTS,
];
