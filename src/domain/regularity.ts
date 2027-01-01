// Consistency metrics. One call returns every timing number the app shows.

import type {
  Band,
  ClockMin,
  ISODate,
  Profile,
  SleepLog,
} from './types';
import {
  addLocalDays,
  circularDiffMin,
  circularMean,
  circularMedian,
  circularSd,
  daysBetween,
  localClockMin,
  localDateOf,
  startOfLocalDay,
  weekdayOf,
  wrapClock,
} from './time';

export interface RegularitySummary {
  windowStart: ISODate;
  windowEnd: ISODate;
  windowDays: number;
  nightsLogged: number;
  nightsInWindow: number;
  napsLogged: number;
  sri: number | null; // -100..100
  regularityScore: number | null; // 0..100
  band: Band;
  wakeSdMin: number | null;
  midpointMeanMin: ClockMin | null;
  midpointSdMin: number | null;
  socialJetlagMin: number | null;
  durationMeanMin: number | null;
  durationMeanDeltaMin: number | null;
  adherencePct: number | null;
  onWindowNights: number;
  streak: { logging: number; anchor: number };
  habitual: {
    sleepStartMedianMin: ClockMin;
    wakeMedianMin: ClockMin;
    midpointMeanMin: ClockMin;
    nights: number;
  } | null;
  sufficient: boolean;
  candidateDates: number;
}

export function activeSleepLogs(logs: SleepLog[]): SleepLog[] {
  return logs.filter((l) => !l.deletedAt);
}

export function inBedMinutes(log: SleepLog): number {
  return Math.max(0, Math.round((new Date(log.wakeTime).getTime() - new Date(log.sleepStart).getTime()) / 60_000));
}

/** Estimated asleep minutes for a night log (time in bed minus the profile's latency). */
export function asleepMinutes(log: SleepLog, sleepLatencyMin: number): number {
  if (log.kind === 'nap') {
    return Math.max(0, Math.min(inBedMinutes(log), Math.round(inBedMinutes(log) * 0.8)));
  }
  return Math.max(0, inBedMinutes(log) - sleepLatencyMin);
}

export function isNightOnWindow(log: SleepLog, profile: Pick<Profile, 'timezone' | 'targetBedtimeMin' | 'wakeAnchorMin'>): boolean {
  if (log.kind !== 'night') return false;
  const tz = profile.timezone;
  const startClock = localClockMin(new Date(log.sleepStart), tz);
  const wakeClock = localClockMin(new Date(log.wakeTime), tz);
  const startDiff = circularDiffMin(startClock, profile.targetBedtimeMin);
  const wakeDiff = circularDiffMin(wakeClock, profile.wakeAnchorMin);
  return startDiff >= -15 && startDiff <= 30 && Math.abs(wakeDiff) <= 30;
}

export function bandForScore(score: number | null): Band {
  if (score == null) return 'baseline';
  if (score >= 85) return 'strong';
  if (score >= 70) return 'steady';
  if (score >= 40) return 'building';
  return 'irregular';
}

export function lastNDates(endDate: ISODate, days: number): ISODate[] {
  const dates: ISODate[] = [];
  for (let i = days - 1; i >= 0; i--) dates.push(addLocalDays(endDate, -i));
  return dates;
}

export function sriBandLabel(band: Band): string {
  switch (band) {
    case 'strong':
      return 'Strong';
    case 'steady':
      return 'Steady';
    case 'building':
      return 'Building';
    case 'irregular':
      return 'Irregular';
    default:
      return 'Baseline building';
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** SRI (Phillips et al., 2017) from per-day asleep-minute arrays. Exported for tests and reuse. */
export function computeSriFromArrays(arrays: Uint8Array[]): number {
  const n = arrays.length;
  let pairSum = 0;
  let pairs = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = arrays[i];
      const b = arrays[j];
      let matched = 0;
      for (let m = 0; m < 1440; m++) {
        if (a[m] === b[m]) matched++;
      }
      pairSum += matched / 1440;
      pairs++;
    }
  }
  const pSame = pairSum / pairs;
  return round2(100 * (2 * pSame - 1));
}

function computeSri(logs: SleepLog[], dates: ISODate[], tz: Profile['timezone']): {
  sri: number | null;
  candidateDates: number;
} {
  const arrays = new Map<ISODate, Uint8Array>();
  for (const date of dates) arrays.set(date, new Uint8Array(1440));

  for (const log of logs) {
    const s = new Date(log.sleepStart).getTime();
    const e = new Date(log.wakeTime).getTime();
    for (const date of dates) {
      const dayStart = startOfLocalDay(date, tz).getTime();
      const dayEnd = startOfLocalDay(addLocalDays(date, 1), tz).getTime();
      const os = Math.max(s, dayStart);
      const oe = Math.min(e, dayEnd);
      if (oe <= os) continue;
      const arr = arrays.get(date)!;
      let startMin = localClockMin(new Date(os), tz);
      let endMin = localClockMin(new Date(oe), tz);
      if (os <= dayStart) startMin = 0;
      if (oe >= dayEnd) endMin = 1440;
      if (endMin > startMin) {
        arr.fill(1, startMin, endMin);
      } else if (endMin < startMin) {
        // Rare DST fall-back crossing: mark both ends of the local day.
        arr.fill(1, startMin, 1440);
        arr.fill(1, 0, endMin);
      }
      if (endMin === 0 && oe >= dayEnd) arr.fill(1, startMin, 1440);
    }
  }

  const candidates: Uint8Array[] = [];
  for (const date of dates) {
    const arr = arrays.get(date)!;
    const total = arr.reduce((sum, v) => sum + v, 0);
    if (total >= 30) candidates.push(arr);
  }
  const n = candidates.length;
  if (n < 4) return { sri: null, candidateDates: n };
  return { sri: computeSriFromArrays(candidates), candidateDates: n };
}

function streakEnding(endDate: ISODate, predicate: (date: ISODate) => boolean): number {
  let cursor = endDate;
  if (!predicate(cursor)) cursor = addLocalDays(cursor, -1);
  let count = 0;
  while (count < 3650 && predicate(cursor)) {
    count++;
    cursor = addLocalDays(cursor, -1);
  }
  return count;
}

export interface RegularityInput {
  logs: SleepLog[];
  profile: Pick<
    Profile,
    | 'timezone'
    | 'wakeAnchorMin'
    | 'targetBedtimeMin'
    | 'sleepLatencyMin'
    | 'timeFormat'
  >;
  now: Date;
  windowDays?: number;
}

export function summarizeRegularity(input: RegularityInput): RegularitySummary {
  const windowDays = input.windowDays ?? 7;
  const tz = input.profile.timezone;
  const endDate = localDateOf(input.now, tz);
  const dates = lastNDates(endDate, windowDays);
  const dateSet = new Set(dates);
  const logs = activeSleepLogs(input.logs);

  const nights = logs
    .filter((l) => l.kind === 'night' && dateSet.has(l.localDate))
    .sort((a, b) => a.sleepStart.localeCompare(b.sleepStart));
  const naps = logs.filter((l) => l.kind === 'nap' && dateSet.has(l.localDate));

  const { sri, candidateDates } = computeSri(logs, dates, tz);
  const regularityScore = sri == null ? null : Math.round(Math.min(100, Math.max(0, sri)));
  const band = bandForScore(regularityScore);

  const startClocks = nights.map((l) => localClockMin(new Date(l.sleepStart), tz));
  const wakeClocks = nights.map((l) => localClockMin(new Date(l.wakeTime), tz));
  const midClocks = nights.map((l) => {
    const s = new Date(l.sleepStart).getTime();
    const e = new Date(l.wakeTime).getTime();
    return localClockMin(new Date((s + e) / 2), tz);
  });

  const wakeSdMin = wakeClocks.length >= 2 ? round2(circularSd(wakeClocks) ?? 0) : null;
  const midpointMeanMin = midClocks.length > 0 ? round2(circularMean(midClocks)) : null;
  const midpointSdMin = midClocks.length >= 2 ? round2(circularSd(midClocks) ?? 0) : null;

  // Social jetlag: weekend vs weekday midpoint difference.
  let socialJetlagMin: number | null = null;
  const weekendMids: ClockMin[] = [];
  const weekdayMids: ClockMin[] = [];
  nights.forEach((l, i) => {
    const wd = weekdayOf(l.localDate);
    if (wd === 0 || wd === 6) weekendMids.push(midClocks[i]);
    else weekdayMids.push(midClocks[i]);
  });
  if (weekendMids.length >= 2 && weekdayMids.length >= 2) {
    const weekendMean = circularMean(weekendMids);
    const weekdayMean = circularMean(weekdayMids);
    socialJetlagMin = Math.round(Math.abs(circularDiffMin(weekendMean, weekdayMean)));
  }

  const durationMeanMin =
    nights.length > 0
      ? Math.round(
          nights.reduce((sum, l) => sum + asleepMinutes(l, input.profile.sleepLatencyMin), 0) /
            nights.length,
        )
      : null;

  // Previous-window duration delta.
  const prevDates = lastNDates(addLocalDays(dates[0], -1), windowDays);
  const prevSet = new Set(prevDates);
  const prevNights = logs.filter((l) => l.kind === 'night' && prevSet.has(l.localDate));
  let durationMeanDeltaMin: number | null = null;
  if (prevNights.length >= 4 && durationMeanMin != null) {
    const prevMean = Math.round(
      prevNights.reduce((sum, l) => sum + asleepMinutes(l, input.profile.sleepLatencyMin), 0) /
        prevNights.length,
    );
    durationMeanDeltaMin = durationMeanMin - prevMean;
  }

  const onWindowNights = nights.filter((l) => isNightOnWindow(l, input.profile)).length;
  const adherencePct = nights.length > 0 ? Math.round((onWindowNights / nights.length) * 100) : null;

  const loggedDates = new Set(logs.map((l) => l.localDate));
  const anchorDates = new Set(nights.filter((l) => isNightOnWindowOnAnchor(l, input.profile)).map((l) => l.localDate));
  const logging = streakEnding(endDate, (d) => loggedDates.has(d));
  const anchor = streakEnding(endDate, (d) => anchorDates.has(d));

  const habitual =
    nights.length >= 3
      ? {
          sleepStartMedianMin: round2(circularMedian(startClocks)),
          wakeMedianMin: round2(circularMedian(wakeClocks)),
          midpointMeanMin: round2(circularMean(midClocks)),
          nights: nights.length,
        }
      : null;

  return {
    windowStart: dates[0],
    windowEnd: dates[windowDays - 1],
    windowDays,
    nightsLogged: nights.length,
    nightsInWindow: windowDays,
    napsLogged: naps.length,
    sri,
    regularityScore,
    band,
    wakeSdMin,
    midpointMeanMin,
    midpointSdMin,
    socialJetlagMin,
    durationMeanMin,
    durationMeanDeltaMin,
    adherencePct,
    onWindowNights,
    streak: { logging, anchor },
    habitual,
    sufficient: candidateDates >= 4 && nights.length >= 3,
    candidateDates,
  };
}

export function isNightOnWindowOnAnchor(
  log: SleepLog,
  profile: Pick<Profile, 'timezone' | 'wakeAnchorMin'>,
): boolean {
  if (log.kind !== 'night') return false;
  const wakeClock = localClockMin(new Date(log.wakeTime), profile.timezone);
  return Math.abs(circularDiffMin(wakeClock, profile.wakeAnchorMin)) <= 30;
}

/** Inclusive circular range check without wrapping surprises. */
export function clockWithin(startClock: ClockMin, fromClock: ClockMin, toClock: ClockMin): boolean {
  const diff = circularDiffMin(startClock, fromClock);
  const span = wrapClock(toClock - fromClock);
  return diff >= 0 && diff <= span;
}

export { daysBetween };
