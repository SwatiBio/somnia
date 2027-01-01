// Time foundations. Every clock/DST bug has one home.
// All functions are pure and accept an explicit instant and IANA timezone.

import { TZDate } from '@date-fns/tz';
import type { ClockMin, ISODate, ISODateTime, TimeFormat, Tz } from './types';

export const MINUTES_PER_DAY = 1440;

export interface LocalParts {
  year: number;
  month: number; // 1..12
  day: number;
  hour: number;
  minute: number;
  second: number;
  clockMin: ClockMin;
  date: ISODate;
}

export interface ResolvedInstant {
  at: Date;
  iso: ISODateTime;
  localDate: ISODate;
  shiftedDays: 0 | 1;
  dstNote: string | null;
}

const partsFormatters = new Map<Tz, Intl.DateTimeFormat>();

function formatterFor(tz: Tz): Intl.DateTimeFormat {
  let f = partsFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatters.set(tz, f);
  }
  return f;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function localParts(at: Date | TZDate, tz: Tz): LocalParts {
  const parts = formatterFor(tz).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((p) => p.type === type);
    return found ? Number(found.value) : 0;
  };
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = get('hour') % 24;
  const minute = get('minute');
  const second = get('second');
  const date = `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
  return { year, month, day, hour, minute, second, clockMin: hour * 60 + minute, date };
}

export function localClockMin(at: Date, tz: Tz): ClockMin {
  const p = localParts(at, tz);
  return p.hour * 60 + p.minute;
}

export function localDateOf(at: Date, tz: Tz): ISODate {
  return localParts(at, tz).date;
}

/** Parse 'YYYY-MM-DD' into numeric parts. */
export function parseISODate(date: ISODate): { year: number; month: number; day: number } {
  const [y, m, d] = date.split('-').map(Number);
  return { year: y, month: m, day: d };
}

/** Pure calendar arithmetic on ISO dates. */
export function addLocalDays(date: ISODate, days: number): ISODate {
  const { year, month, day } = parseISODate(date);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function daysBetween(from: ISODate, to: ISODate): number {
  const a = parseISODate(from);
  const b = parseISODate(to);
  return Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000,
  );
}

/** 0 = Sunday .. 6 = Saturday. */
export function weekdayOf(date: ISODate): number {
  const { year, month, day } = parseISODate(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Construct the instant for a wall-clock time on a local calendar date. */
function localWallTime(date: ISODate, clockMin: ClockMin, tz: Tz): Date {
  const { year, month, day } = parseISODate(date);
  const hour = Math.floor(clockMin / 60);
  const minute = clockMin % 60;
  const t = TZDate.tz(tz, year, month - 1, day, hour, minute, 0, 0);
  return new Date(t.getTime());
}

export function startOfLocalDay(date: ISODate, tz: Tz): Date {
  return localWallTime(date, 0, tz);
}

/** Construct the instant for a wall-clock time on a specific local date (DST-normalized). */
export function instantAtLocal(date: ISODate, clockMin: ClockMin, tz: Tz): Date {
  return localWallTime(date, wrapClock(clockMin), tz);
}

/** Resolve the next occurrence of a local wall-clock time. */
export function resolveNextLocal(clockMin: ClockMin, tz: Tz, now: Date): ResolvedInstant {
  const target = wrapClock(clockMin);
  const nowParts = localParts(now, tz);
  let date = nowParts.date;
  let at = localWallTime(date, target, tz);
  let shiftedDays: 0 | 1 = 0;
  let dstNote: string | null = null;

  const describe = (candidate: Date, requested: ClockMin, forDate: ISODate): string | null => {
    const actual = localClockMin(candidate, tz);
    const actualDate = localDateOf(candidate, tz);
    if (actual !== Math.round(requested)) {
      return `${formatClock(requested, '12h')} doesn't exist on this date in your timezone; using ${formatClock(actual, '12h')}.`;
    }
    if (actualDate !== forDate) return null;
    // Repeated wall time (DST fall-back): the same wall time appears again one hour later.
    const plusHour = new Date(candidate.getTime() + 3_600_000);
    if (localClockMin(plusHour, tz) === Math.round(requested) && localDateOf(plusHour, tz) === forDate) {
      return `${formatClock(requested, '12h')} happens twice on this date in your timezone; using the first one.`;
    }
    return null;
  };

  let note = describe(at, target, date);
  if (at.getTime() <= now.getTime() + 60_000) {
    date = addLocalDays(nowParts.date, 1);
    at = localWallTime(date, target, tz);
    shiftedDays = 1;
    note = describe(at, target, date);
  }
  dstNote = note;

  return { at, iso: at.toISOString(), localDate: localDateOf(at, tz), shiftedDays, dstNote };
}

export function wrapClock(min: number): ClockMin {
  const m = ((min % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return m;
}

/** Signed smallest difference a - b on the clock, in [-720, 720). */
export function circularDiffMin(a: ClockMin, b: ClockMin): number {
  const d = wrapClock(a - b);
  return d >= 720 ? d - 1440 : d;
}

function circularOffsets(values: ClockMin[]): { median: number; offsets: number[] } {
  const sorted = values.map(wrapClock).sort((x, y) => x - y);
  const n = sorted.length;
  let cut = n - 1;
  let maxGap = -1;
  for (let i = 0; i < n; i++) {
    const next = i === n - 1 ? sorted[0] + 1440 : sorted[i + 1];
    const gap = next - sorted[i];
    if (gap > maxGap) {
      maxGap = gap;
      cut = i;
    }
  }
  const start = (cut + 1) % n;
  const unwrapped: number[] = [];
  for (let k = 0; k < n; k++) {
    const v = sorted[(start + k) % n];
    unwrapped.push(v < sorted[start] ? v + 1440 : v);
  }
  const mid = Math.floor(n / 2);
  const median = wrapClock(n % 2 === 1 ? unwrapped[mid] : (unwrapped[mid - 1] + unwrapped[mid]) / 2);
  const offsets = values.map((v) => circularDiffMin(wrapClock(v), median));
  return { median, offsets };
}

export function circularMedian(values: ClockMin[]): ClockMin {
  if (values.length === 0) return 0;
  return circularOffsets(values).median;
}

export function circularMean(values: ClockMin[]): ClockMin {
  if (values.length === 0) return 0;
  const { median, offsets } = circularOffsets(values);
  const mean = offsets.reduce((sum, o) => sum + o, 0) / offsets.length;
  return wrapClock(median + mean);
}

/** Sample SD (n-1) of clock values, unwrapped around their circular median. */
export function circularSd(values: ClockMin[]): number | null {
  if (values.length < 2) return null;
  const { offsets } = circularOffsets(values);
  const n = offsets.length;
  const mean = offsets.reduce((s, o) => s + o, 0) / n;
  const variance = offsets.reduce((s, o) => s + (o - mean) ** 2, 0) / (n - 1);
  return Math.sqrt(variance);
}

export function formatClock(min: number, format: TimeFormat): string {
  const total = Math.round(wrapClock(min));
  const hour = Math.floor(total / 60) % 24;
  const minute = total % 60;
  if (format === '24h') return `${pad2(hour)}:${pad2(minute)}`;
  const period = hour < 12 ? 'am' : 'pm';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${pad2(minute)} ${period}`;
}

export function formatDuration(min: number | null | undefined): string {
  if (min == null) return '--';
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0) return m > 0 ? `${h} h ${m} m` : `${h} h`;
  return `${m} m`;
}

/** "Today" / "Tomorrow" / "Sat, Jun 13" for an instant in the user's timezone. */
export function formatDateLabel(at: Date, tz: Tz, now: Date): string {
  const d = localDateOf(at, tz);
  const today = localDateOf(now, tz);
  if (d === today) return 'Today';
  if (d === addLocalDays(today, 1)) return 'Tomorrow';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(at);
}

/** "Sep 22 to 28" style label for a week range. */
export function formatWeekRange(weekStart: ISODate, weekEnd: ISODate): string {
  const fmt = (date: ISODate, withMonth: boolean): string => {
    const { year, month, day } = parseISODate(date);
    const d = new Date(Date.UTC(year, month - 1, day));
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      month: withMonth ? 'short' : undefined,
      day: 'numeric',
    }).format(d);
  };
  return `${fmt(weekStart, true)} to ${fmt(weekEnd, false)}`;
}

/** Local clock time of an ISO instant in a timezone. */
export function instantClockMin(iso: ISODateTime, tz: Tz): ClockMin {
  return localClockMin(new Date(iso), tz);
}

/** Local date label for an instant. */
export function instantDate(iso: ISODateTime, tz: Tz): ISODate {
  return localDateOf(new Date(iso), tz);
}
