import { useEffect, useState } from 'react';
import type { GameState } from '../engine/types';
import { CONTENT } from '../content';
import { pendingChoices, useGameStore } from '../store/gameStore';
import { ChoiceModal } from './ChoiceModal';
import { DeathScreen } from './DeathScreen';
import { LifeLog } from './LifeLog';
import { Notice } from './Notice';
import { PeoplePanel } from './PeoplePanel';
import { SavePanel } from './SavePanel';
import { StartScreen } from './StartScreen';
import { StatBars } from './StatBars';
import { WorkPanel } from './WorkPanel';
import { formatMoney } from './format';

/**
 * The whole game, in three bands: who you are at the top, what happened in the
 * middle, and what you can do at the bottom — within a thumb's reach on a
 * phone, which is where the frequent action belongs.
 */

/** Which secondary panel is open. One at a time, by construction. */
type Panel = 'people' | 'work' | 'save' | null;

function Header({ game }: { game: GameState }): React.JSX.Element {
  const { character } = game;
  return (
    <header className="bg-surface border-line sticky top-0 z-10 border-b">
      <div className="mx-auto flex max-w-prose flex-col gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {character.name}
          </h1>
          <p className="text-ink-muted shrink-0 text-sm tabular-nums">
            Age {character.age} &middot; {game.currentYear}
          </p>
        </div>
        <div className="text-ink-muted -mt-2 flex items-baseline justify-between gap-3 text-sm">
          <span className="truncate">{character.job?.title ?? 'Not working'}</span>
          <span
            className={`shrink-0 tabular-nums ${character.money < 0 ? 'text-negative font-medium' : ''}`}
          >
            {formatMoney(character.money)}
          </span>
        </div>
        <StatBars stats={character.stats} />
      </div>
    </header>
  );
}

function ActionBar({
  game,
  onAge,
  onReopen,
  onOpenPanel,
}: {
  game: GameState;
  onAge: () => void;
  onReopen: () => void;
  onOpenPanel: (panel: Panel) => void;
}): React.JSX.Element {
  const waiting = game.pendingChoice !== null;

  return (
    <div className="bg-surface border-line sticky bottom-0 border-t">
      <div className="mx-auto flex max-w-prose flex-col gap-3 px-4 py-4 sm:px-6">
        {waiting ? (
          <button
            type="button"
            onClick={onReopen}
            className="border-accent bg-accent-soft text-ink min-h-12 rounded-xl border px-6 text-base font-semibold"
          >
            A decision is waiting
          </button>
        ) : (
          <button
            type="button"
            onClick={onAge}
            className="bg-accent text-ink-inverse hover:bg-accent-hover min-h-12 rounded-xl px-6 text-base font-semibold transition-colors"
          >
            Age one year
          </button>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOpenPanel('people')}
            className="border-line hover:bg-surface-sunken min-h-11 flex-1 rounded-lg border text-sm font-medium transition-colors"
          >
            People
          </button>
          <button
            type="button"
            onClick={() => onOpenPanel('work')}
            className="border-line hover:bg-surface-sunken min-h-11 flex-1 rounded-lg border text-sm font-medium transition-colors"
          >
            Work
          </button>
          <button
            type="button"
            onClick={() => onOpenPanel('save')}
            className="border-line hover:bg-surface-sunken min-h-11 flex-1 rounded-lg border text-sm font-medium transition-colors"
          >
            This life
          </button>
        </div>

        <p className="text-ink-faint text-center text-xs">
          Seed <span className="font-mono">{game.seed}</span>
        </p>
      </div>
    </div>
  );
}

export function App(): React.JSX.Element {
  const game = useGameStore((store) => store.game);
  const startLife = useGameStore((store) => store.startLife);
  const ageOneYear = useGameStore((store) => store.ageOneYear);
  const chooseOption = useGameStore((store) => store.chooseOption);
  const interactWith = useGameStore((store) => store.interactWith);
  const applyForJob = useGameStore((store) => store.applyForJob);
  const resign = useGameStore((store) => store.resign);
  const notice = useGameStore((store) => store.notice);
  const dismissNotice = useGameStore((store) => store.dismissNotice);
  const exportLife = useGameStore((store) => store.exportLife);
  const importLife = useGameStore((store) => store.importLife);
  const abandonLife = useGameStore((store) => store.abandonLife);

  const [panel, setPanel] = useState<Panel>(null);

  // Whether the player has stepped out of the open decision. Purely a view
  // concern: the decision itself lives in game state and does not go away.
  const [dismissed, setDismissed] = useState(false);
  const pendingId = game?.pendingChoice?.eventId ?? null;
  useEffect(() => setDismissed(false), [pendingId]);

  if (game && !game.character.alive) {
    return (
      <>
        {notice !== null && <Notice message={notice} onDismiss={dismissNotice} />}
        <DeathScreen
          game={game}
          ribbons={CONTENT.ribbons}
          onExport={exportLife}
          onNewLife={() => startLife()}
        />
      </>
    );
  }

  if (!game) {
    return (
      <>
        {notice !== null && <Notice message={notice} onDismiss={dismissNotice} />}
        <StartScreen onStart={startLife} />
      </>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header game={game} />
      {notice !== null && <Notice message={notice} onDismiss={dismissNotice} />}
      <LifeLog log={game.log} />
      <ActionBar
        game={game}
        onAge={ageOneYear}
        onReopen={() => setDismissed(false)}
        onOpenPanel={setPanel}
      />

      <PeoplePanel
        open={panel === 'people'}
        game={game}
        onClose={() => setPanel(null)}
        onInteract={interactWith}
      />

      <WorkPanel
        open={panel === 'work'}
        game={game}
        jobs={CONTENT.jobs}
        onClose={() => setPanel(null)}
        onTakeJob={applyForJob}
        onQuit={resign}
      />

      <SavePanel
        open={panel === 'save'}
        game={game}
        onClose={() => setPanel(null)}
        onExport={exportLife}
        onImport={(file) => {
          setPanel(null);
          void importLife(file);
        }}
        onAbandon={() => {
          setPanel(null);
          abandonLife();
        }}
      />

      {game.pendingChoice && (
        <ChoiceModal
          open={!dismissed && panel === null}
          question={game.pendingChoice.text}
          choices={pendingChoices(game)}
          onChoose={chooseOption}
          onDismiss={() => setDismissed(true)}
        />
      )}
    </div>
  );
}
