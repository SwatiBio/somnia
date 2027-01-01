// Night timing chart: rows are dates, x axis runs 18:00 -> 18:00 next day so a night fits one row.

import { useState } from 'react';
import type { Profile, SleepLog } from '../../domain/types';
import {
  addLocalDays,
  formatClock,
  localClockMin,
  localDateOf,
  parseISODate,
  weekdayOf,
  wrapClock,
} from '../../domain/time';
import { inBedMinutes } from '../../domain/regularity';

const AXIS_START = 18 * 60; // 18:00
const AXIS_LEN = 24 * 60;
const LEFT = 46;
const TRACK_W = 300;
const TOP = 20;
const ROW_H = 28;

function xForClock(minutesFromStart: number): number {
  return LEFT + (Math.min(AXIS_LEN, Math.max(0, minutesFromStart)) / AXIS_LEN) * TRACK_W;
}

function posFromClock(clockMin: number): number {
  return wrapClock(clockMin - AXIS_START);
}

function shortDate(date: string): string {
  const { month, day } = parseISODate(date);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekdayOf(date)];
  return `${wd} ${month}/${day}`;
}

const TICKS: Array<{ min: number; label: string; sparse: boolean }> = [
  { min: 0, label: '6 pm', sparse: true },
  { min: 180, label: '9 pm', sparse: false },
  { min: 360, label: '12 am', sparse: true },
  { min: 540, label: '3 am', sparse: false },
  { min: 720, label: '6 am', sparse: true },
  { min: 900, label: '9 am', sparse: false },
  { min: 1080, label: '12 pm', sparse: true },
  { min: 1260, label: '3 pm', sparse: false },
  { min: 1440, label: '6 pm', sparse: true },
];

export interface NightTimingChartProps {
  logs: SleepLog[];
  profile: Pick<Profile, 'timezone' | 'targetBedtimeMin' | 'wakeAnchorMin' | 'timeFormat'>;
  now: Date;
  days?: number;
}

export function NightTimingChart({ logs, profile, now, days = 14 }: NightTimingChartProps) {
  const [showTable, setShowTable] = useState(false);
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const tz = profile.timezone;
  const today = localDateOf(now, tz);
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) dates.push(addLocalDays(today, -i));

  const active = logs.filter((l) => !l.deletedAt);
  const rows = dates
    .map((date) => {
      const nights = active.filter((l) => l.kind === 'night' && l.localDate === date);
      const night = nights.length ? nights[nights.length - 1] : null;
      const naps = active.filter((l) => l.kind === 'nap' && l.localDate === date);
      return { date, night, naps };
    })
    .filter((r) => r.night || r.naps.length > 0);

  const windowStartPos = posFromClock(profile.targetBedtimeMin);
  const windowLen = (() => {
    const raw = wrapClock(profile.wakeAnchorMin - profile.targetBedtimeMin);
    return raw === 0 ? 1440 : raw;
  })();
  const windowEndPos = windowStartPos + windowLen;

  const totalH = TOP + rows.length * ROW_H + 26;
  const detail = rows.find((r) => r.date === activeDate) ?? null;

  const tableRows = rows.flatMap((r) => {
    const out: Array<{ date: string; kind: string; start: string; wake: string; duration: string }> = [];
    if (r.night) {
      out.push({
        date: r.date,
        kind: 'Night',
        start: formatClock(localClockMin(new Date(r.night.sleepStart), tz), profile.timeFormat),
        wake: formatClock(localClockMin(new Date(r.night.wakeTime), tz), profile.timeFormat),
        duration: `${inBedMinutes(r.night)} min`,
      });
    }
    for (const nap of r.naps) {
      out.push({
        date: r.date,
        kind: 'Nap',
        start: formatClock(localClockMin(new Date(nap.sleepStart), tz), profile.timeFormat),
        wake: formatClock(localClockMin(new Date(nap.wakeTime), tz), profile.timeFormat),
        duration: `${inBedMinutes(nap)} min`,
      });
    }
    return out;
  });

  return (
    <div>
      <svg
        viewBox={`0 0 360 ${totalH}`}
        role="group"
        aria-label={`Sleep timing over the last ${rows.length} logged days. Each row is focusable; a table with the same data follows.`}
        className="block w-full"
      >
        {/* target window band */}
        <rect
          x={xForClock(windowStartPos)}
          y={TOP - 6}
          width={Math.max(0, xForClock(windowEndPos) - xForClock(windowStartPos))}
          height={rows.length * ROW_H + 6}
          rx="4"
          fill="var(--chart-sleep)"
          opacity="0.14"
        />
        {/* grid + labels */}
        {TICKS.map((t) => {
          const x = LEFT + (t.min / AXIS_LEN) * TRACK_W;
          return (
            <g key={t.min}>
              <line x1={x} y1={TOP - 6} x2={x} y2={TOP + rows.length * ROW_H} stroke="var(--line)" strokeWidth="0.8" opacity="0.6" />
              {t.sparse && (
                <text x={x} y={TOP + rows.length * ROW_H + 14} textAnchor="middle" fontSize="8" fill="var(--ink-muted)">
                  {t.label}
                </text>
              )}
            </g>
          );
        })}

        {rows.map((row, index) => {
          const y = TOP + index * ROW_H;
          const parts: Array<{ key: string; x: number; w: number; color: string; h: number; yOff: number; label: string }> = [];
          if (row.night) {
            const startClock = localClockMin(new Date(row.night.sleepStart), tz);
            const dur = inBedMinutes(row.night);
            const x1 = LEFT + (posFromClock(startClock) / AXIS_LEN) * TRACK_W;
            const x2 = Math.min(LEFT + TRACK_W, x1 + (dur / AXIS_LEN) * TRACK_W);
            const wakeClock = localClockMin(new Date(row.night.wakeTime), tz);
            const offAnchor = Math.abs(wrapClock(wakeClock - profile.wakeAnchorMin + 720) - 720) > 30;
            parts.push({
              key: row.night.id,
              x: x1,
              w: Math.max(2, x2 - x1),
              color: 'var(--chart-sleep)',
              h: 11,
              yOff: 6,
              label: `Night, ${formatClock(startClock, profile.timeFormat)} to ${formatClock(wakeClock, profile.timeFormat)}${offAnchor ? ', wake outside anchor band' : ''}`,
            });
            if (offAnchor) {
              parts.push({
                key: `${row.night.id}-cap`,
                x: x2 - 2,
                w: 4,
                color: 'var(--chart-alert)',
                h: 11,
                yOff: 6,
                label: '',
              });
            }
          }
          for (const nap of row.naps) {
            const startClock = localClockMin(new Date(nap.sleepStart), tz);
            const dur = inBedMinutes(nap);
            const x1 = LEFT + (posFromClock(startClock) / AXIS_LEN) * TRACK_W;
            parts.push({
              key: nap.id,
              x: x1,
              w: Math.max(2, (dur / AXIS_LEN) * TRACK_W),
              color: 'var(--chart-nap)',
              h: 5,
              yOff: 18,
              label: `Nap, ${formatClock(startClock, profile.timeFormat)}, ${dur} min`,
            });
          }
          const rowLabel = `${shortDate(row.date)}: ${parts.filter((p) => p.label).map((p) => p.label).join('; ')}`;
          return (
            <g
              key={row.date}
              role="button"
              tabIndex={0}
              aria-label={rowLabel}
              aria-pressed={activeDate === row.date}
              style={{ cursor: 'pointer' }}
              onClick={() => setActiveDate(row.date === activeDate ? null : row.date)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setActiveDate(row.date === activeDate ? null : row.date);
                }
              }}
            >
              <rect x="0" y={y} width="360" height={ROW_H} fill={activeDate === row.date ? 'var(--surface-2)' : 'transparent'} />
              <text x="2" y={y + 17} fontSize="9" fill="var(--ink-muted)">
                {shortDate(row.date)}
              </text>
              {parts.map((part) =>
                part.label ? (
                  <rect key={part.key} x={part.x} y={y + part.yOff} width={part.w} height={part.h} rx="4" fill={part.color} />
                ) : (
                  <circle key={part.key} cx={part.x + 2} cy={y + part.yOff + 5.5} r="2.6" fill={part.color} />
                ),
              )}
            </g>
          );
        })}
      </svg>

      {detail && detail.night && (
        <p className="mt-1.5 text-sm text-ink-muted" aria-live="polite">
          {shortDate(detail.date)}: {detail.night.kind === 'night' ? 'Night' : 'Nap'},{' '}
          {formatClock(localClockMin(new Date(detail.night.sleepStart), tz), profile.timeFormat)} to{' '}
          {formatClock(localClockMin(new Date(detail.night.wakeTime), tz), profile.timeFormat)} ({inBedMinutes(detail.night)} min).
          Target window: {formatClock(profile.targetBedtimeMin, profile.timeFormat)} to{' '}
          {formatClock(profile.wakeAnchorMin, profile.timeFormat)}.
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm" style={{ background: 'var(--chart-sleep)' }} /> Sleep
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-4 rounded-sm" style={{ background: 'var(--chart-nap)' }} /> Nap
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: 'var(--chart-alert)' }} /> Wake outside anchor band
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm opacity-40" style={{ background: 'var(--chart-sleep)' }} /> Target window
        </span>
      </div>

      <button
        type="button"
        className="mt-3 min-h-9 text-sm font-medium text-primary-text underline underline-offset-4"
        aria-expanded={showTable}
        onClick={() => setShowTable((v) => !v)}
      >
        {showTable ? 'Hide table' : 'Show as table'}
      </button>
      {showTable && (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Sleep timing by date</caption>
            <thead>
              <tr className="border-b border-line text-ink-muted">
                <th scope="col" className="py-1.5 pr-2 font-medium">Date</th>
                <th scope="col" className="py-1.5 pr-2 font-medium">Type</th>
                <th scope="col" className="py-1.5 pr-2 font-medium">Start</th>
                <th scope="col" className="py-1.5 pr-2 font-medium">Wake</th>
                <th scope="col" className="py-1.5 font-medium">In bed</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r, i) => (
                <tr key={`${r.date}-${r.kind}-${i}`} className="border-b border-line/60">
                  <td className="py-1.5 pr-2 text-ink-muted">{r.date}</td>
                  <td className="py-1.5 pr-2">{r.kind}</td>
                  <td className="py-1.5 pr-2 tabular">{r.start}</td>
                  <td className="py-1.5 pr-2 tabular">{r.wake}</td>
                  <td className="py-1.5 tabular">{r.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
