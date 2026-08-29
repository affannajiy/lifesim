import { useId, useState } from 'react';
import { seedFromInput } from '../store/seed';

/**
 * The first-use state.
 *
 * A blank panel tells a new player nothing, so this screen says what the game
 * is, gives one obvious action, and puts everything else behind a link.
 *
 * The seed field is the second half of the determinism promise: the number
 * shown at the bottom of a life can be typed back in here, and the same life
 * happens again. It is optional, tucked away, and empty by default — a required
 * field between somebody and the start of a game would be a poor trade.
 */
export function StartScreen({
  onStart,
}: {
  onStart: (seed?: number) => void;
}): React.JSX.Element {
  const seedFieldId = useId();
  const [showSeed, setShowSeed] = useState(false);
  const [seed, setSeed] = useState('');

  const begin = (): void => {
    onStart(seed.trim() === '' ? undefined : seedFromInput(seed));
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          A life, one year at a time
        </h1>
        <p className="text-ink-muted leading-relaxed text-pretty">
          You are born as somebody you did not choose. Press Age to live a year:
          things happen, some of them ask you a question, and eventually it ends.
          Then you find out what the whole thing added up to.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={begin}
          className="bg-accent text-ink-inverse hover:bg-accent-hover min-h-12 rounded-xl px-6 text-base font-semibold transition-colors"
        >
          Begin a life
        </button>

        {showSeed ? (
          <div className="flex flex-col gap-2">
            <label htmlFor={seedFieldId} className="text-ink-muted text-sm">
              Seed &mdash; the same seed lives the same life
            </label>
            <input
              id={seedFieldId}
              type="text"
              inputMode="text"
              autoComplete="off"
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') begin();
              }}
              placeholder="Leave empty for a random one"
              className="border-line bg-surface min-h-11 rounded-lg border px-3 font-mono text-sm"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowSeed(true)}
            className="text-ink-faint hover:text-ink-muted min-h-11 text-sm transition-colors"
          >
            Start from a particular seed
          </button>
        )}
      </div>
    </main>
  );
}
