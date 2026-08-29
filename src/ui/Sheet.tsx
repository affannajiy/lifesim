import { useEffect, useId, useRef } from 'react';

/**
 * The one panel component.
 *
 * Every secondary screen — people, work, saving — is this, so they all open,
 * close, trap focus, and respond to Escape the same way. Building each one
 * separately is how a product ends up with three dialogs and three behaviours.
 *
 * One layout note that is not cosmetic: the display utility is `hidden
 * open:flex`, never a bare `flex`. The UA sheet closes a dialog with
 * `dialog:not([open]) { display: none }` — one class, same specificity as a
 * Tailwind utility, and the utility is declared later, so a plain `flex` here
 * silently wins and every panel renders in the page at once.
 *
 * Native `<dialog>` again: focus handling and the inert background come with
 * the element, and a hand-built version owes both.
 */

interface SheetProps {
  readonly open: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: React.ReactNode;
}

export function Sheet({ open, title, onClose, children }: SheetProps): React.JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  // Every panel is mounted at once and only one is open, so a fixed id would
  // put three copies of it in the document.
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className="bg-surface text-ink m-auto hidden max-h-[85dvh] open:flex w-[min(32rem,calc(100vw-1.5rem))] flex-col rounded-2xl border border-line p-0 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="border-line flex items-center justify-between gap-4 border-b px-5 py-4">
        <h2 id={titleId} className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="text-ink-muted hover:bg-surface-sunken hover:text-ink -mr-2 flex size-11 items-center justify-center rounded-lg text-xl leading-none transition-colors"
        >
          <span aria-hidden="true">&times;</span>
          <span className="sr-only">Close</span>
        </button>
      </div>

      <div className="overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
    </dialog>
  );
}
