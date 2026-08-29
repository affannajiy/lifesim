import { useEffect, useId, useRef } from 'react';
import type { Choice } from '../engine/types';

/**
 * The decision that blocks the year.
 *
 * Built on the native `<dialog>` element, which brings the focus trap, the
 * backdrop, the inert background, and Escape-to-close with it. A hand-rolled
 * modal would owe every one of those and usually pays only two.
 *
 * Escape is deliberately left working. The decision still has to be made — the
 * year cannot end without it — so closing the dialog reveals a banner that
 * reopens it. A modal with no exit is a trap; a modal you can step out of and
 * return to is a pause.
 */

interface ChoiceModalProps {
  readonly open: boolean;
  readonly question: string;
  readonly choices: readonly Choice[];
  readonly onChoose: (index: number) => void;
  readonly onDismiss: () => void;
}

export function ChoiceModal({
  open,
  question,
  choices,
  onChoose,
  onDismiss,
}: ChoiceModalProps): React.JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const questionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onDismiss}
      aria-labelledby={questionId}
      className="bg-surface text-ink m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line p-0 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex flex-col gap-5 p-6">
        <p id={questionId} className="text-base leading-relaxed font-medium">
          {question}
        </p>

        <ul className="flex flex-col gap-2">
          {choices.map((choice, index) => (
            <li key={choice.label}>
              <button
                type="button"
                onClick={() => onChoose(index)}
                className="border-line hover:border-accent hover:bg-accent-soft flex min-h-11 w-full items-center rounded-xl border px-4 py-3 text-left text-sm leading-snug transition-colors"
              >
                {choice.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
