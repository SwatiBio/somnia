// 28-day logging heat strip: 4 rows x 7 columns.

import type { ISODate } from '../../domain/types';
import { parseISODate, weekdayOf } from '../../domain/time';
import { cx } from '../components/ui';

export interface HeatCell {
  date: ISODate;
  logged: boolean;
  onWindow: boolean;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function LoggingHeatStrip({
  cells,
  onSelect,
}: {
  cells: HeatCell[];
  onSelect?: (date: ISODate) => void;
}) {
  const firstWeekday = cells.length > 0 ? weekdayOf(cells[0].date) : 0;
  const padded: Array<HeatCell | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...cells,
  ];
  while (padded.length % 7 !== 0) padded.push(null);

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-ink-muted" aria-hidden="true">
        {WEEKDAY_HEADERS.map((d) => (
          <span key={d}>{d.slice(0, 1)}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1.5" role="group" aria-label="Last 28 days of sleep logs">
        {padded.map((cell, index) => {
          if (!cell) return <span key={`empty-${index}`} aria-hidden="true" className="h-7 rounded-md" />;
          const { month, day } = parseISODate(cell.date);
          const state = !cell.logged ? 'no log' : cell.onWindow ? 'logged, on window' : 'logged';
          const label = `${month}/${day}: ${state}`;
          const className = cx(
            'h-7 rounded-md border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--focus-ring)]',
            !cell.logged && 'border-line bg-surface-2',
            cell.logged && 'border-transparent bg-chart-sleep/65',
            cell.onWindow && 'ring-2 ring-primary-text',
          );
          return onSelect ? (
            <button
              key={cell.date}
              type="button"
              aria-label={label}
              title={label}
              className={className}
              onClick={() => onSelect(cell.date)}
            />
          ) : (
            <span key={cell.date} role="img" aria-label={label} title={label} className={className} />
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm border border-line bg-surface-2" /> No log
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-chart-sleep/65" /> Logged
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-chart-sleep/65 ring-2 ring-primary-text" /> On window
        </span>
      </div>
    </div>
  );
}
