import { useEffect, useMemo, useRef } from 'react';
import type { LogEntry, LogTone } from '../engine/types';

/**
 * The life so far, oldest at the top.
 *
 * `role="log"` is the honest role for an append-only history and carries a
 * polite live region with it, so a new year is announced without stealing
 * focus. Entries are grouped by year, because a wall of undated sentences is
 * the one thing this screen must not become.
 */

interface YearGroup {
  readonly year: number;
  readonly age: number;
  readonly entries: readonly LogEntry[];
}

function groupByYear(log: readonly LogEntry[]): readonly YearGroup[] {
  const groups: YearGroup[] = [];
  for (const entry of log) {
    const current = groups[groups.length - 1];
    if (current && current.year === entry.year) {
      groups[groups.length - 1] = {
        ...current,
        entries: [...current.entries, entry],
      };
    } else {
      groups.push({ year: entry.year, age: entry.age, entries: [entry] });
    }
  }
  return groups;
}

/**
 * Tone is carried by a rule down the left edge *and* by a short prefix that only
 * a screen reader hears, so the meaning survives without colour vision.
 */
const TONE: Record<LogTone, { rule: string; text: string; label: string }> = {
  positive: { rule: 'border-positive', text: 'text-ink', label: 'Good news: ' },
  negative: { rule: 'border-negative', text: 'text-ink', label: 'Bad news: ' },
  neutral: { rule: 'border-line-strong', text: 'text-ink-muted', label: '' },
};

export function LifeLog({ log }: { log: readonly LogEntry[] }): React.JSX.Element {
  const groups = useMemo(() => groupByYear(log), [log]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    endRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' });
  }, [log.length]);

  return (
    <div
      role="log"
      aria-label="Life so far"
      className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6"
    >
      <ol className="mx-auto flex max-w-prose flex-col gap-6">
        {groups.map((group) => (
          <li key={`${group.year}-${group.entries[0]?.id ?? ''}`}>
            <h2 className="text-ink-faint mb-2 flex items-center gap-3 text-xs font-semibold tracking-widest uppercase">
              <span className="whitespace-nowrap">
                Age {group.age} &middot; {group.year}
              </span>
              <span className="bg-line h-px flex-1" aria-hidden="true" />
            </h2>
            <ul className="flex flex-col gap-2">
              {group.entries.map((entry) => {
                const tone = TONE[entry.tone];
                return (
                  <li
                    key={entry.id}
                    className={`border-l-2 pl-3 text-[0.9375rem] leading-relaxed ${tone.rule} ${tone.text}`}
                  >
                    <span className="sr-only">{tone.label}</span>
                    {entry.text}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      <div ref={endRef} />
    </div>
  );
}
