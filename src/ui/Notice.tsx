/**
 * A problem worth telling the player about.
 *
 * `role="status"` announces the message without moving focus, which is the
 * correct behaviour for something the player did not ask for. The text says
 * what happened and what to do; it never carries an error code, and it never
 * says the player did anything wrong.
 */
export function Notice({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}): React.JSX.Element {
  return (
    <div
      role="status"
      className="border-negative bg-negative-soft text-ink mx-auto flex w-full max-w-prose items-start gap-3 border-b px-4 py-3 sm:px-6"
    >
      <span aria-hidden="true" className="text-negative pt-0.5 leading-none font-bold">
        !
      </span>
      <p className="flex-1 text-sm leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="hover:bg-surface -my-1 -mr-2 flex size-9 shrink-0 items-center justify-center rounded-lg text-lg leading-none transition-colors"
      >
        <span aria-hidden="true">&times;</span>
        <span className="sr-only">Dismiss</span>
      </button>
    </div>
  );
}
