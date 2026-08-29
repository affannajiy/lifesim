/**
 * Engine constants.
 *
 * Every number here is a rule of the simulation, not a piece of content. A
 * number that describes *the world* (a salary, an event weight) belongs in
 * `src/content`. A number that describes *the machine* belongs here, named, so
 * no magic value ends up inline in a function.
 */

/** Stats are integers on a closed 0..100 scale. */
export const STAT_MIN = 0;
export const STAT_MAX = 100;

/**
 * Happiness pulls back towards this over time. Without mean reversion a single
 * good or bad year would pin the stat at an extreme for the rest of the life.
 */
export const HAPPINESS_BASELINE = 55;

/** Fraction of the gap to the baseline that happiness closes each year. */
export const HAPPINESS_REVERSION = 0.08;

/**
 * How far the body recovers each year towards what is normal for its age.
 *
 * Only ever upward. A character above the line for their age keeps every point
 * they earned; one knocked below it by an injury heals back some of the way.
 * Without this, a long life is a one-way ratchet of accumulated setbacks and
 * nobody reaches eighty.
 */
export const HEALTH_RECOVERY = 0.12;

/**
 * Below this, the body stops bouncing back.
 *
 * Without a floor, recovery makes an empty health bar unreachable and the stat
 * stops carrying any stakes. With it, falling this far is genuinely dangerous
 * and the bar on screen is the warning.
 */
export const HEALTH_RECOVERY_FLOOR = 25;

/** The health a life tends towards, before this age. */
export const HEALTH_CEILING_PEAK = 100;
export const HEALTH_CEILING_PEAK_AGE = 25;
/** Points the ceiling falls per year after that, and where it stops. */
export const HEALTH_CEILING_DECLINE = 0.9;
export const HEALTH_CEILING_FLOOR = 20;

/** Nobody lives past this. The final backstop on the mortality curve. */
export const MAX_AGE = 120;

/**
 * How many recently-drawn event ids to hold out of the next draw. Four covers
 * roughly two years at one or two events a year.
 */
export const RECENT_EVENT_MEMORY = 4;

/** Bumped whenever the shape of `GameState` changes. See `migrateSave`. */
export const SAVE_VERSION = 1;

/** Id prefixes. Ids are `prefix-counter`, counted by `GameState.nextEntityId`. */
export const ID_PREFIX = {
  character: 'char',
  log: 'log',
  relationship: 'rel',
} as const;
