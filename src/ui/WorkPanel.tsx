import { RETIREMENT_AGE, isJobOpen, jobRequirementText } from '../engine/money';
import type { GameState, JobDefinition } from '../engine/types';
import { Sheet } from './Sheet';
import { formatMoney } from './format';

/**
 * Work: what you do now, and what you could do instead.
 *
 * Jobs out of reach stay on the list with the reason written next to them. A
 * hidden job teaches nothing; a locked one that says "needs a degree" teaches
 * the whole progression in four words.
 */

interface WorkPanelProps {
  readonly open: boolean;
  readonly game: GameState;
  readonly jobs: readonly JobDefinition[];
  readonly onClose: () => void;
  readonly onTakeJob: (jobId: string) => void;
  readonly onQuit: () => void;
}

function JobRow({
  game,
  job,
  onTakeJob,
}: {
  game: GameState;
  job: JobDefinition;
  onTakeJob: (jobId: string) => void;
}): React.JSX.Element {
  const isOpen = isJobOpen(game, job);
  const requirement = jobRequirementText(game, job);
  const current = game.character.job?.definitionId === job.id;

  return (
    <li>
      <button
        type="button"
        disabled={!isOpen || current}
        onClick={() => onTakeJob(job.id)}
        className="border-line hover:border-accent hover:bg-accent-soft disabled:hover:border-line flex min-h-14 w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-transparent"
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{job.title}</span>
          <span className="text-ink-faint block text-xs">
            {current ? 'Your job now' : (requirement ?? (job.partTime === true ? 'Part-time' : 'Open to you'))}
          </span>
        </span>
        <span className="shrink-0 text-sm tabular-nums">{formatMoney(job.salary)}</span>
      </button>
    </li>
  );
}

export function WorkPanel({
  open,
  game,
  jobs,
  onClose,
  onTakeJob,
  onQuit,
}: WorkPanelProps): React.JSX.Element {
  const { character } = game;
  const retired = character.age >= RETIREMENT_AGE;

  return (
    <Sheet open={open} title="Work" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <section className="bg-surface-sunken rounded-xl p-4">
          <p className="text-ink-muted text-xs font-semibold tracking-widest uppercase">
            Currently
          </p>
          {character.job ? (
            <>
              <p className="mt-1 font-medium">{character.job.title}</p>
              <p className="text-ink-muted mt-1 text-sm">
                {formatMoney(character.job.salary)} a year, {character.job.yearsHeld}{' '}
                {character.job.yearsHeld === 1 ? 'year' : 'years'} in.
              </p>
              <button
                type="button"
                onClick={onQuit}
                className="border-line hover:bg-surface mt-3 min-h-11 w-full rounded-lg border text-sm font-medium transition-colors"
              >
                Hand in your notice
              </button>
            </>
          ) : (
            <p className="text-ink-muted mt-1 text-sm">
              {retired
                ? 'You have retired, and the pension covers most of it.'
                : 'You are not working.'}
            </p>
          )}
        </section>

        {!retired && (
          <section>
            <h3 className="text-ink-muted mb-2 text-xs font-semibold tracking-widest uppercase">
              Openings
            </h3>
            <ul className="flex flex-col gap-2">
              {jobs.map((job) => (
                <JobRow key={job.id} game={game} job={job} onTakeJob={onTakeJob} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}
