import { useId, useState } from 'react';
import type { GameState } from '../engine/types';
import { Sheet } from './Sheet';

/**
 * Saving, exporting, importing, and starting over.
 *
 * The life auto-saves every year, so this panel is not where saving happens —
 * it is where the player takes a copy out of the browser, brings one back, or
 * deliberately ends a life. The first line says so, because a panel called
 * "Save" that does not have a save button needs to explain itself.
 */

interface SavePanelProps {
  readonly open: boolean;
  readonly game: GameState;
  readonly onClose: () => void;
  readonly onExport: () => void;
  readonly onImport: (file: File) => void;
  readonly onAbandon: () => void;
}

export function SavePanel({
  open,
  game,
  onClose,
  onExport,
  onImport,
  onAbandon,
}: SavePanelProps): React.JSX.Element {
  const fileInputId = useId();
  const [dragging, setDragging] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const takeFirstFile = (files: FileList | null): void => {
    const file = files?.item(0);
    if (file) onImport(file);
  };

  return (
    <Sheet open={open} title="This life" onClose={onClose}>
      <div className="flex flex-col gap-6">
        <p className="text-ink-muted text-sm leading-relaxed">
          The life saves itself in this browser after every year. Export it to
          keep a copy somewhere safer, or to carry it to another machine.
        </p>

        <section className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onExport}
            className="bg-accent text-ink-inverse hover:bg-accent-hover min-h-12 rounded-xl px-5 text-sm font-semibold transition-colors"
          >
            Export {game.character.name}, age {game.character.age}
          </button>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-ink-muted text-xs font-semibold tracking-widest uppercase">
            Load a saved life
          </h3>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              takeFirstFile(event.dataTransfer.files);
            }}
            className={`rounded-xl border border-dashed p-4 text-center transition-colors ${
              dragging ? 'border-accent bg-accent-soft' : 'border-line-strong'
            }`}
          >
            <p className="text-ink-muted text-sm">Drop a save file here, or</p>

            {/* The button is the accessible route; the drop zone is the
                shortcut. A drag-only control would strand anybody who cannot
                drag (WCAG 2.5.7). */}
            <label
              htmlFor={fileInputId}
              className="border-line hover:bg-surface-sunken mt-2 inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4 text-sm font-medium transition-colors"
            >
              Choose a file
            </label>
            <input
              id={fileInputId}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                takeFirstFile(event.target.files);
                // Clearing lets the same file be chosen twice in a row.
                event.target.value = '';
              }}
            />
          </div>

          <p className="text-ink-faint text-xs leading-relaxed">
            Loading a save replaces the life on screen. Export this one first if
            you want to keep it.
          </p>
        </section>

        <section className="border-line flex flex-col gap-2 border-t pt-5">
          {confirming ? (
            <>
              <p className="text-sm leading-relaxed">
                End {game.character.name}&rsquo;s life at {game.character.age} and
                delete the saved copy? This cannot be undone.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="border-line hover:bg-surface-sunken min-h-11 flex-1 rounded-lg border text-sm font-medium transition-colors"
                >
                  Keep this life
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false);
                    onAbandon();
                  }}
                  className="border-negative text-negative hover:bg-negative-soft min-h-11 flex-1 rounded-lg border text-sm font-medium transition-colors"
                >
                  Delete this life
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="text-ink-muted hover:text-negative min-h-11 text-sm font-medium transition-colors"
            >
              Abandon this life and start again
            </button>
          )}
        </section>
      </div>
    </Sheet>
  );
}
