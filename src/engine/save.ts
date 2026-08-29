/**
 * Reading and writing a save.
 *
 * A save file is **untrusted input**. It arrives from a file picker, so it may
 * have been hand-edited, truncated by a failed download, written by a newer
 * version of the game, or crafted deliberately. Everything in this file exists
 * because one of those is going to happen.
 *
 * The posture:
 *
 * - **Deny by default.** A field is accepted because it matched a rule, never
 *   because nothing objected to it. An unknown field is dropped rather than
 *   carried through, so a save cannot smuggle state into the engine.
 * - **Reject, do not repair.** A malformed save produces a message the player
 *   can act on, not a half-rebuilt life that fails three years later. The one
 *   exception is `rngState`, where every 32-bit value is a legitimate state and
 *   normalising is the correct reading, not a guess.
 * - **Bound everything.** Arrays, strings, and numbers all have caps. A file
 *   claiming five million log entries must fail on the size check, not in the
 *   renderer.
 * - **Say what is wrong in plain words.** The message names the field. It never
 *   contains a stack trace or an internal path.
 *
 * `JSON.parse` is the only deserialiser used, and its result is never merged
 * into an object with `Object.assign` — every field below is copied out
 * explicitly, which is also what keeps a `__proto__` key in the file inert.
 */

import { SAVE_VERSION, STAT_MAX, STAT_MIN } from './constants';
import { normalizeSeed } from './rng';
import type {
  Character,
  EducationStage,
  Gender,
  GameState,
  Job,
  LogEntry,
  LogTone,
  PendingChoice,
  Relationship,
  RelationshipType,
} from './types';

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------

/** A save larger than this is refused before it is parsed. */
export const MAX_SAVE_BYTES = 2 * 1024 * 1024;

/** A very long life writes a few hundred lines. This is far above that. */
const MAX_LOG_ENTRIES = 20000;
const MAX_RELATIONSHIPS = 500;
const MAX_FIRED_EVENT_IDS = 5000;
const MAX_TEXT_LENGTH = 1000;
const MAX_NAME_LENGTH = 120;
const MAX_ID_LENGTH = 120;
/** Ages, years, and money all sit inside this. It exists to stop `1e308`. */
const MAX_NUMBER = 1e12;

const GENDERS: readonly Gender[] = ['male', 'female'];
const TONES: readonly LogTone[] = ['positive', 'negative', 'neutral'];
const EDUCATION_STAGES: readonly EducationStage[] = [
  'none',
  'primary',
  'secondary',
  'highSchool',
  'university',
  'graduated',
  'droppedOut',
];
const RELATIONSHIP_TYPES: readonly RelationshipType[] = [
  'mother',
  'father',
  'sibling',
  'friend',
  'partner',
  'child',
];

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

export type SaveResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly reason: string };

/** Thrown inside the validators and caught once, at the entry point. */
class InvalidSave extends Error {}

function reject(message: string): never {
  throw new InvalidSave(message);
}

// ---------------------------------------------------------------------------
// Field readers
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readRecord(value: unknown, field: string): Record<string, unknown> {
  if (!isRecord(value)) reject(`"${field}" should be an object.`);
  return value;
}

function readNumber(source: Record<string, unknown>, field: string): number {
  const value = source[field];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    reject(`"${field}" should be a number.`);
  }
  if (Math.abs(value) > MAX_NUMBER) reject(`"${field}" is out of range.`);
  return value;
}

function readInteger(
  source: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
): number {
  const value = readNumber(source, field);
  if (!Number.isInteger(value)) reject(`"${field}" should be a whole number.`);
  if (value < min || value > max) {
    reject(`"${field}" should be between ${min} and ${max}.`);
  }
  return value;
}

function readString(
  source: Record<string, unknown>,
  field: string,
  maxLength: number,
): string {
  const value = source[field];
  if (typeof value !== 'string') reject(`"${field}" should be text.`);
  if (value.length > maxLength) reject(`"${field}" is too long.`);
  return value;
}

function readBoolean(source: Record<string, unknown>, field: string): boolean {
  const value = source[field];
  if (typeof value !== 'boolean') reject(`"${field}" should be true or false.`);
  return value;
}

/** An allowlist read: the value must be one of the listed members. */
function readMember<T extends string>(
  source: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
): T {
  const value = source[field];
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    reject(`"${field}" is not a value this game recognises.`);
  }
  return value as T;
}

function readArray(
  source: Record<string, unknown>,
  field: string,
  maxLength: number,
): readonly unknown[] {
  const value = source[field];
  if (!Array.isArray(value)) reject(`"${field}" should be a list.`);
  if (value.length > maxLength) reject(`"${field}" holds more entries than a life can.`);
  return value;
}

function readStringArray(
  source: Record<string, unknown>,
  field: string,
  maxLength: number,
): readonly string[] {
  return readArray(source, field, maxLength).map((entry, index) => {
    if (typeof entry !== 'string' || entry.length > MAX_ID_LENGTH) {
      reject(`"${field}" holds something that is not an id at position ${index}.`);
    }
    return entry;
  });
}

// ---------------------------------------------------------------------------
// Entity readers
// ---------------------------------------------------------------------------

function readStats(value: unknown): Character['stats'] {
  const stats = readRecord(value, 'stats');
  return {
    health: readInteger(stats, 'health', STAT_MIN, STAT_MAX),
    happiness: readInteger(stats, 'happiness', STAT_MIN, STAT_MAX),
    smarts: readInteger(stats, 'smarts', STAT_MIN, STAT_MAX),
    looks: readInteger(stats, 'looks', STAT_MIN, STAT_MAX),
  };
}

function readJob(value: unknown): Job | null {
  if (value === null) return null;
  const job = readRecord(value, 'job');
  return {
    definitionId: readString(job, 'definitionId', MAX_ID_LENGTH),
    title: readString(job, 'title', MAX_NAME_LENGTH),
    salary: readInteger(job, 'salary', -MAX_NUMBER, MAX_NUMBER),
    yearsHeld: readInteger(job, 'yearsHeld', 0, 200),
  };
}

function readRelationship(value: unknown, index: number): Relationship {
  const person = readRecord(value, `relationships[${index}]`);
  return {
    id: readString(person, 'id', MAX_ID_LENGTH),
    name: readString(person, 'name', MAX_NAME_LENGTH),
    type: readMember(person, 'type', RELATIONSHIP_TYPES),
    gender: readMember(person, 'gender', GENDERS),
    age: readInteger(person, 'age', 0, 200),
    closeness: readInteger(person, 'closeness', STAT_MIN, STAT_MAX),
    alive: readBoolean(person, 'alive'),
  };
}

function readLogEntry(value: unknown, index: number): LogEntry {
  const entry = readRecord(value, `log[${index}]`);
  return {
    id: readString(entry, 'id', MAX_ID_LENGTH),
    year: readInteger(entry, 'year', -MAX_NUMBER, MAX_NUMBER),
    age: readInteger(entry, 'age', 0, 200),
    text: readString(entry, 'text', MAX_TEXT_LENGTH),
    tone: readMember(entry, 'tone', TONES),
    milestone: readBoolean(entry, 'milestone'),
  };
}

function readCharacter(value: unknown): Character {
  const character = readRecord(value, 'character');
  const relationships = readArray(character, 'relationships', MAX_RELATIONSHIPS).map(
    readRelationship,
  );

  const causeOfDeath = character.causeOfDeath;
  if (causeOfDeath !== null && typeof causeOfDeath !== 'string') {
    reject('"causeOfDeath" should be text or empty.');
  }
  if (typeof causeOfDeath === 'string' && causeOfDeath.length > MAX_TEXT_LENGTH) {
    reject('"causeOfDeath" is too long.');
  }

  return {
    id: readString(character, 'id', MAX_ID_LENGTH),
    name: readString(character, 'name', MAX_NAME_LENGTH),
    gender: readMember(character, 'gender', GENDERS),
    birthYear: readInteger(character, 'birthYear', -MAX_NUMBER, MAX_NUMBER),
    age: readInteger(character, 'age', 0, 200),
    country: readString(character, 'country', MAX_NAME_LENGTH),
    stats: readStats(character.stats),
    money: readInteger(character, 'money', -MAX_NUMBER, MAX_NUMBER),
    job: readJob(character.job),
    education: readMember(character, 'education', EDUCATION_STAGES),
    relationships,
    alive: readBoolean(character, 'alive'),
    causeOfDeath,
  };
}

function readPendingChoice(value: unknown): PendingChoice | null {
  if (value === null) return null;
  const pending = readRecord(value, 'pendingChoice');
  return {
    eventId: readString(pending, 'eventId', MAX_ID_LENGTH),
    text: readString(pending, 'text', MAX_TEXT_LENGTH),
  };
}

// ---------------------------------------------------------------------------
// Migration
// ---------------------------------------------------------------------------

/**
 * Turn an already-parsed value into a `GameState`, or say why it cannot be one.
 *
 * Named `migrateSave` because version handling is its first job. Today there is
 * only one version, so there is nothing to upgrade — but the branch is written,
 * and the version is checked before anything else is read, so a future format
 * change has one obvious place to live.
 */
export function migrateSave(input: unknown): SaveResult {
  try {
    const save = readRecord(input, 'save');
    const version = readInteger(save, 'saveVersion', 0, 1000);

    if (version > SAVE_VERSION) {
      return {
        ok: false,
        reason: `This save was made by a newer version of the game (save format ${version}, this build reads ${SAVE_VERSION}). Update the game and try again.`,
      };
    }

    // Older formats would be upgraded here, one step per version, before the
    // fields below are read. Version 1 is the first, so there is nothing to do.

    const character = readCharacter(save.character);

    const state: GameState = {
      saveVersion: SAVE_VERSION,
      seed: readInteger(save, 'seed', 0, MAX_NUMBER),
      // Every 32-bit value is a valid generator state, so this one field is
      // normalised rather than rejected.
      rngState: normalizeSeed(readNumber(save, 'rngState')),
      currentYear: readInteger(save, 'currentYear', -MAX_NUMBER, MAX_NUMBER),
      character,
      log: readArray(save, 'log', MAX_LOG_ENTRIES).map(readLogEntry),
      firedEventIds: readStringArray(save, 'firedEventIds', MAX_FIRED_EVENT_IDS),
      recentEventIds: readStringArray(save, 'recentEventIds', 100),
      peakMoney: readInteger(save, 'peakMoney', -MAX_NUMBER, MAX_NUMBER),
      yearsWorked: readInteger(save, 'yearsWorked', 0, 200),
      yearsInDebt: readInteger(save, 'yearsInDebt', 0, 200),
      interactedThisYear: readStringArray(save, 'interactedThisYear', MAX_RELATIONSHIPS),
      pendingChoice: readPendingChoice(save.pendingChoice),
      nextEntityId: readInteger(save, 'nextEntityId', 1, MAX_NUMBER),
    };

    return { ok: true, state };
  } catch (error) {
    if (error instanceof InvalidSave) {
      return { ok: false, reason: `This save file is not readable: ${error.message}` };
    }
    // Anything else is a bug in this file rather than a bad save, and the
    // player still gets a message they can act on instead of a blank screen.
    return {
      ok: false,
      reason: 'This save file could not be read. It may be from a different game.',
    };
  }
}

// ---------------------------------------------------------------------------
// Text form
// ---------------------------------------------------------------------------

/** The save file's contents. Indented, because a player may well open it. */
export function serializeSave(state: GameState): string {
  return JSON.stringify(state, null, 2);
}

/** Parse and validate in one step. The only entry point callers need. */
export function parseSave(text: string): SaveResult {
  if (text.length > MAX_SAVE_BYTES) {
    return { ok: false, reason: 'That file is too large to be a save.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'That file is not valid JSON.' };
  }

  return migrateSave(parsed);
}

/**
 * A file name for a life.
 *
 * The character name is rebuilt from an allowlist rather than escaped: it ends
 * up in a download path, and a name is never a reason to trust a string.
 */
export function saveFileName(state: GameState): string {
  const safeName = state.character.name
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .toLowerCase();
  return `life-${safeName === '' ? 'unnamed' : safeName}-${state.character.age}.json`;
}
