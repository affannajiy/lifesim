/**
 * The content bundle handed to the engine.
 *
 * One import for the store, one argument for the engine, and a single place to
 * swap the whole world out in a test.
 */

import type { Content } from '../engine/types';
import { ALL_EVENTS } from './events';
import { JOBS } from './jobs';
import { RIBBONS } from './ribbons';

export { DEFAULT_COUNTRY, NAME_POOL } from './names';

export const CONTENT: Content = {
  events: ALL_EVENTS,
  jobs: JOBS,
  ribbons: RIBBONS,
};
