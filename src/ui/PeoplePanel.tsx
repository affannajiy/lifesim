import { interactionBlockedReason } from '../engine/game';
import { INTERACTIONS, relationLabel } from '../engine/relationships';
import type { GameState, Relationship } from '../engine/types';
import { Sheet } from './Sheet';

/**
 * Everyone in the life, and the one thing you may do with each of them this
 * year.
 *
 * When an action is unavailable the panel says why in words rather than
 * offering a dead button. A greyed row with no explanation is the most common
 * way an interface makes somebody feel they have done something wrong.
 */

interface PeoplePanelProps {
  readonly open: boolean;
  readonly game: GameState;
  readonly onClose: () => void;
  readonly onInteract: (relationshipId: string, interactionId: string) => void;
}

/** Living first, then in the order a person would list their family. */
const TYPE_ORDER: readonly string[] = [
  'mother',
  'father',
  'sibling',
  'partner',
  'child',
  'friend',
];

function sortPeople(people: readonly Relationship[]): readonly Relationship[] {
  return [...people].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    return TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);
  });
}

function PersonCard({
  game,
  person,
  onInteract,
}: {
  game: GameState;
  person: Relationship;
  onInteract: (relationshipId: string, interactionId: string) => void;
}): React.JSX.Element {
  const blocked = interactionBlockedReason(game, person);

  return (
    <li className="border-line rounded-xl border p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium">
          {person.name}
          <span className="text-ink-muted ml-2 text-sm font-normal">
            your {relationLabel(person)}
          </span>
        </p>
        <p className="text-ink-faint shrink-0 text-sm tabular-nums">
          {person.alive ? `${person.age}` : `died at ${person.age}`}
        </p>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="bg-surface-sunken h-1.5 flex-1 overflow-hidden rounded-full" aria-hidden="true">
          <div
            className="bg-accent h-full rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${person.alive ? person.closeness : 0}%` }}
          />
        </div>
        <p className="text-ink-muted text-xs tabular-nums">
          Closeness {person.alive ? person.closeness : 0}
        </p>
      </div>

      {blocked === null ? (
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {INTERACTIONS.map((interaction) => {
            const tooExpensive = interaction.cost > game.character.money;
            return (
              <li key={interaction.id}>
                <button
                  type="button"
                  disabled={tooExpensive}
                  onClick={() => onInteract(person.id, interaction.id)}
                  className="border-line hover:border-accent hover:bg-accent-soft flex min-h-11 w-full flex-col justify-center rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-transparent"
                >
                  <span>{interaction.label}</span>
                  {interaction.note !== undefined && (
                    <span className="text-ink-faint text-xs">{interaction.note}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-ink-faint mt-3 text-sm">{blocked}</p>
      )}
    </li>
  );
}

export function PeoplePanel({
  open,
  game,
  onClose,
  onInteract,
}: PeoplePanelProps): React.JSX.Element {
  const people = sortPeople(game.character.relationships);

  return (
    <Sheet open={open} title="People" onClose={onClose}>
      {people.length === 0 ? (
        <p className="text-ink-muted py-6 text-center text-sm">
          There is nobody in this life yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {people.map((person) => (
            <PersonCard
              key={person.id}
              game={game}
              person={person}
              onInteract={onInteract}
            />
          ))}
        </ul>
      )}
    </Sheet>
  );
}
