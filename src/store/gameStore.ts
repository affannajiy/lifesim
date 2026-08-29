/**
 * The seam between the engine and the browser.
 *
 * Everything impure lives on this side of the line: the clock that decides a
 * birth year, the source of the seed, and the save file. The store never
 * implements a rule of the game — it calls the engine and holds the result.
 *
 * Every action goes through `commit`, which is also the auto-save point. One
 * write path means the save can never quietly fall a year behind the screen.
 */

import { create } from 'zustand';
import { CONTENT, DEFAULT_COUNTRY, NAME_POOL } from '../content';
import { availableChoices } from '../engine/events';
import {
  advanceYear,
  interact,
  newGame,
  quitJob,
  resolveChoice,
  takeJob,
} from '../engine/game';
import type { Choice, GameState } from '../engine/types';
import {
  clearStorage,
  downloadSave,
  loadFromStorage,
  readSaveFile,
  saveToStorage,
} from './persistence';
import { createSeed } from './seed';

export interface GameStore {
  /** `null` before the first life is started. */
  game: GameState | null;
  /**
   * The last thing that went wrong, in words the player can act on. Shown as a
   * dismissible banner; never a stack trace and never an error code.
   */
  notice: string | null;

  startLife: (seed?: number) => void;
  ageOneYear: () => void;
  chooseOption: (index: number) => void;
  interactWith: (relationshipId: string, interactionId: string) => void;
  applyForJob: (jobId: string) => void;
  resign: () => void;

  exportLife: () => void;
  importLife: (file: File) => Promise<void>;
  abandonLife: () => void;
  dismissNotice: () => void;
}

/** What was in storage when the page loaded. */
const restored = loadFromStorage();

export const useGameStore = create<GameStore>()((set, get) => {
  /**
   * Apply a new state and auto-save it.
   *
   * A failed save is reported once and does not block play: the life continues
   * in memory, and the player is told to export it if they want to keep it.
   */
  const commit = (game: GameState): void => {
    const written = saveToStorage(game);
    set({ game, notice: written.ok ? null : written.reason });
  };

  /** Every game action has the same shape: read, guard, transform, commit. */
  const step = (transform: (game: GameState) => GameState): void => {
    const { game } = get();
    if (!game) return;
    commit(transform(game));
  };

  return {
    game: restored?.ok === true ? restored.state : null,
    notice: restored?.ok === false ? restored.reason : null,

    startLife: (seed?: number) => {
      commit(
        newGame({
          seed: seed ?? createSeed(),
          // The engine has no clock, so the calendar is handed to it here.
          startYear: new Date().getFullYear(),
          names: NAME_POOL,
          country: DEFAULT_COUNTRY,
        }),
      );
    },

    ageOneYear: () => step((game) => advanceYear(game, CONTENT)),
    chooseOption: (index) => step((game) => resolveChoice(game, CONTENT, index)),
    interactWith: (relationshipId, interactionId) =>
      step((game) => interact(game, relationshipId, interactionId)),
    applyForJob: (jobId) => step((game) => takeJob(game, CONTENT, jobId)),
    resign: () => step(quitJob),

    exportLife: () => {
      const { game } = get();
      if (!game) return;
      try {
        downloadSave(game);
      } catch {
        set({ notice: 'The file could not be downloaded. Check the browser settings.' });
      }
    },

    importLife: async (file: File) => {
      const result = await readSaveFile(file);
      if (!result.ok) {
        set({ notice: result.reason });
        return;
      }
      commit(result.state);
    },

    abandonLife: () => {
      clearStorage();
      set({ game: null, notice: null });
    },

    dismissNotice: () => set({ notice: null }),
  };
});

/**
 * The options behind the open modal, or an empty list when nothing is pending.
 *
 * Lives here rather than in the component because it needs the content bundle,
 * and a component that imports content starts to make decisions the engine
 * should be making.
 */
export function pendingChoices(game: GameState | null): readonly Choice[] {
  if (!game?.pendingChoice) return [];
  const event = CONTENT.events.find(
    (candidate) => candidate.id === game.pendingChoice?.eventId,
  );
  return event ? availableChoices(game, event) : [];
}
