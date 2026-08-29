import { awardRibbons, summarizeLife } from '../engine/summary';
import type { GameState, RibbonDefinition, StatKey } from '../engine/types';
import { formatMoney } from './format';

/**
 * The end.
 *
 * A full screen rather than a panel over the game, because it is a different
 * thing entirely — the life is no longer being played, it is being read. People
 * judge an experience by its strongest moment and its last one, and for this
 * game they are the same moment, so it gets the room.
 *
 * Nothing here decides anything. `summarizeLife` and `awardRibbons` do the
 * reading, and the ribbon rules live in content.
 */

interface DeathScreenProps {
  readonly game: GameState;
  readonly ribbons: readonly RibbonDefinition[];
  readonly onExport: () => void;
  readonly onNewLife: () => void;
}

const STAT_LABELS: readonly (readonly [StatKey, string])[] = [
  ['health', 'Health'],
  ['happiness', 'Happiness'],
  ['smarts', 'Smarts'],
  ['looks', 'Looks'],
];

function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}): React.JSX.Element {
  return (
    <div className="border-line rounded-xl border px-4 py-3">
      <dt className="text-ink-faint text-xs font-semibold tracking-widest uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">
        {value}
        {note !== undefined && (
          <span className="text-ink-muted block text-sm font-normal">{note}</span>
        )}
      </dd>
    </div>
  );
}

export function DeathScreen({
  game,
  ribbons,
  onExport,
  onNewLife,
}: DeathScreenProps): React.JSX.Element {
  const life = summarizeLife(game);
  const awarded = awardRibbons(life, ribbons);

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-5 py-10 sm:px-8 sm:py-16">
      <header className="flex flex-col gap-2">
        <p className="text-ink-faint text-xs font-semibold tracking-widest uppercase">
          {life.birthYear} &ndash; {life.deathYear}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {life.name}
        </h1>
        <p className="text-ink-muted text-lg leading-relaxed text-pretty">
          Died at {life.ageAtDeath} of {life.causeOfDeath}
        </p>
      </header>

      {awarded.length > 0 && (
        <section aria-labelledby="ribbons-heading" className="flex flex-col gap-3">
          <h2
            id="ribbons-heading"
            className="text-ink-faint text-xs font-semibold tracking-widest uppercase"
          >
            What this life is remembered for
          </h2>
          <ul className="flex flex-col gap-2">
            {awarded.map((ribbon) => (
              <li
                key={ribbon.id}
                className="border-accent bg-accent-soft rounded-xl border-l-4 px-4 py-3"
              >
                <p className="font-semibold">{ribbon.title}</p>
                <p className="text-ink-muted mt-0.5 text-sm leading-relaxed">
                  {ribbon.description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="figures-heading">
        <h2 id="figures-heading" className="sr-only">
          Where it ended
        </h2>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {STAT_LABELS.map(([key, label]) => (
            <Figure key={key} label={label} value={String(life.finalStats[key])} />
          ))}
          <Figure label="Most held" value={formatMoney(life.peakMoney)} />
          <Figure label="Left behind" value={formatMoney(life.finalMoney)} />
          <Figure
            label="Years worked"
            value={String(life.yearsWorked)}
          />
          <Figure
            label="Still living"
            value={`${life.peopleKnown - life.peopleLost} of ${life.peopleKnown}`}
            note="people you knew"
          />
          {life.closest && (
            <Figure
              label="Closest to"
              value={life.closest.name}
              note={`Closeness ${life.closest.closeness}`}
            />
          )}
        </dl>
      </section>

      <section aria-labelledby="moments-heading" className="flex flex-col gap-3">
        <h2
          id="moments-heading"
          className="text-ink-faint text-xs font-semibold tracking-widest uppercase"
        >
          The moments
        </h2>
        <ol className="flex flex-col gap-2">
          {life.milestones.map((entry) => (
            <li key={entry.id} className="flex gap-3 text-[0.9375rem] leading-relaxed">
              <span className="text-ink-faint w-10 shrink-0 pt-0.5 text-sm tabular-nums">
                {entry.age}
              </span>
              <span className="flex-1">{entry.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="border-line flex flex-col gap-2 border-t pt-6 sm:flex-row">
        <button
          type="button"
          onClick={onNewLife}
          className="bg-accent text-ink-inverse hover:bg-accent-hover min-h-12 flex-1 rounded-xl px-6 text-base font-semibold transition-colors"
        >
          Begin another life
        </button>
        <button
          type="button"
          onClick={onExport}
          className="border-line hover:bg-surface-sunken min-h-12 flex-1 rounded-xl border px-6 text-base font-medium transition-colors"
        >
          Export this one
        </button>
      </footer>

      <p className="text-ink-faint text-center text-xs">
        Seed <span className="font-mono">{game.seed}</span>
      </p>
    </main>
  );
}
