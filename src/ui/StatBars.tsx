import type { StatKey, Stats } from '../engine/types';

/**
 * The four stats, as labelled bars.
 *
 * The number is always written out beside the label, so the bar is decoration
 * and colour never carries meaning on its own (WCAG 1.4.1). That also means the
 * bar itself needs no ARIA: a screen reader reads "Health 72" from the text,
 * and a `role="meter"` would only promise something the text already delivers.
 */

interface StatDisplay {
  readonly key: StatKey;
  readonly label: string;
  /** Written out rather than composed, so Tailwind can see the class name. */
  readonly barClass: string;
}

const STATS: readonly StatDisplay[] = [
  { key: 'health', label: 'Health', barClass: 'bg-stat-health' },
  { key: 'happiness', label: 'Happiness', barClass: 'bg-stat-happiness' },
  { key: 'smarts', label: 'Smarts', barClass: 'bg-stat-smarts' },
  { key: 'looks', label: 'Looks', barClass: 'bg-stat-looks' },
];

export function StatBars({ stats }: { stats: Stats }): React.JSX.Element {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-3">
      {STATS.map(({ key, label, barClass }) => (
        <li key={key}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-ink-muted text-xs font-medium tracking-wide uppercase">
              {label}
            </span>
            <span className="text-sm font-semibold tabular-nums">{stats[key]}</span>
          </div>
          <div
            className="bg-surface-sunken mt-1 h-1.5 overflow-hidden rounded-full"
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-500 ease-out ${barClass}`}
              style={{ width: `${stats[key]}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
