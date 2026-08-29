/**
 * Where a save meets the browser.
 *
 * The engine decides whether a save is *valid*; this file deals with whether it
 * can be *reached*. Those fail differently and are worth keeping apart: a
 * corrupt file is the player's problem to fix, and a full or disabled
 * `localStorage` is the game's problem to survive.
 *
 * Every browser call here is wrapped. `localStorage` throws outright in a
 * locked-down profile, and throws again when the quota is full — an auto-save
 * that takes the game down with it would be worse than no auto-save.
 */

import { MAX_SAVE_BYTES, parseSave, saveFileName, serializeSave } from '../engine/save';
import type { SaveResult } from '../engine/save';
import type { GameState } from '../engine/types';

/** Versioned, so a future format can sit beside this one instead of on top. */
const STORAGE_KEY = 'lifesim.save.v1';

export type StorageOutcome = { readonly ok: true } | { readonly ok: false; readonly reason: string };

function storage(): Storage | null {
  try {
    return globalThis.localStorage;
  } catch {
    // Reading the property itself throws when site data is blocked.
    return null;
  }
}

/** Write the auto-save. Never throws; a failure is returned, not raised. */
export function saveToStorage(state: GameState): StorageOutcome {
  const store = storage();
  if (!store) {
    return { ok: false, reason: 'This browser is not letting the game save locally.' };
  }
  try {
    store.setItem(STORAGE_KEY, serializeSave(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: 'There was no room to save. Export the life to a file to keep it.',
    };
  }
}

/**
 * Read the auto-save.
 *
 * `null` means there was nothing saved, which is not an error. A `SaveResult`
 * with `ok: false` means something was there and could not be read — worth
 * telling the player about, because their previous life is the thing at stake.
 */
export function loadFromStorage(): SaveResult | null {
  const store = storage();
  if (!store) return null;

  let text: string | null;
  try {
    text = store.getItem(STORAGE_KEY);
  } catch {
    return null;
  }

  return text === null ? null : parseSave(text);
}

export function clearStorage(): void {
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing useful to do, and nothing depends on the removal succeeding.
  }
}

/** Hand the current life to the player as a file. */
export function downloadSave(state: GameState): void {
  const blob = new Blob([serializeSave(state)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = saveFileName(state);
  document.body.append(link);
  link.click();
  link.remove();
  // Freed on the next tick so the click has certainly been handled.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Read a file the player chose or dropped.
 *
 * The size is checked before a single byte is read into memory: a file picker
 * will happily hand over a gigabyte, and the type it claims proves nothing.
 */
export async function readSaveFile(file: File): Promise<SaveResult> {
  if (file.size > MAX_SAVE_BYTES) {
    return { ok: false, reason: 'That file is too large to be a save.' };
  }
  try {
    return parseSave(await file.text());
  } catch {
    return { ok: false, reason: 'That file could not be read.' };
  }
}
