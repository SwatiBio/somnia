// Weekly report builder. Reports are reproducible snapshots of a Monday-Sunday local week.

import type {
  Band,
  CompanionState,
  DayEvent,
  Experiment,
  ExperimentCheckin,
  ExperimentKey,
  ExperimentDef,
  ISODate,
  Pattern,
  PatternFeedback,
  Profile,
  ReportExperiment,
  ReportPayload,
  SleepLog,
} from './types';
import {
  addLocalDays,
  formatClock,
  localDateOf,
  startOfLocalDay,
  weekdayOf,
} from './time';
import {
  activeSleepLogs,
  asleepMinutes,
  isNightOnWindow,
  summarizeRegularity,
} from './regularity';
import { detectPatterns } from './patterns';
import {
  autoExperimentHeld,
  isAutoMeasured,
  rankedExperimentKeys,
  scoreRemSupport,
} from './remPlan';
import { EXPERIMENT_BY_KEY, REPORT_HEADLINES } from './catalog';

export function reportIdFor(weekStart: ISODate): string {
  return `report_${weekStart}`;
}

/** Most recent Monday-Sunday local week whose Sunday has already ended. */
export function latestCompleteWeek(now: Date, tz: string): { weekStart: ISODate; weekEnd: ISODate } {
  const today = localDateOf(now, tz);
  const weekday = weekdayOf(today); // 0 = Sunday
  const weekEnd = weekday === 0 ? addLocalDays(today, -7) : addLocalDays(today, -weekday);
  return { weekStart: addLocalDays(weekEnd, -6), weekEnd };
}

function localNoon(date: ISODate, tz: string): Date {
  return new Date(startOfLocalDay(date, tz).getTime() + 12 * 3_600_000);
}

function datesInRange(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  let cursor = start;
  let guard = 0;
  while (cursor <= end && guard < 400) {
    out.push(cursor);
    cursor = addLocalDays(cursor, 1);
    guard++;
  }
  return out;
}

export interface WeeklyReportInput {
  weekStart: ISODate;
  profile: Profile;
  logs: SleepLog[];
  events: DayEvent[];
  experiments: Experiment[];
  checkins: ExperimentCheckin[];
  feedback: PatternFeedback[];
  previousReport?: ReportPayload | null;
  now: Date;
}

function experimentOutcome(
  exp: Experiment,
  weekDates: ISODate[],
  profile: Profile,
  logs: SleepLog[],
  checkins: ExperimentCheckin[],
  today: string,
  durationDelta: number | null,
): ReportExperiment {
  const def: ExperimentDef | undefined = EXPERIMENT_BY_KEY[exp.key];
  const weekSet = new Set(weekDates);
  const start = exp.startDate ?? weekDates[0];
  const rangeStart = start > weekDates[0] ? start : weekDates[0];
  const weekEnd = weekDates[weekDates.length - 1];
  const endCandidate = exp.endDate ?? weekEnd;
  const rangeEnd = endCandidate < weekEnd ? endCandidate : weekEnd;
  const cappedEnd = rangeEnd < today ? rangeEnd : today;
  const range = rangeStart <= cappedEnd ? weekDates.filter((d) => d >= rangeStart && d <= cappedEnd && weekSet.has(d)) : [];

  let eligible = 0;
  let done = 0;
  if (isAutoMeasured(exp.key)) {
    for (const d of range) {
      const held = autoExperimentHeld(exp.key, profile, logs, d);
      if (held !== null) {
        eligible++;
        if (held) done++;
      }
    }
  } else {
    eligible = range.length;
    const doneDates = new Set(
      checkins.filter((c) => c.experimentId === exp.id && c.done && range.includes(c.localDate)).map((c) => c.localDate),
    );
    done = doneDates.size;
  }

  const adherencePct = eligible > 0 ? Math.round((done / eligible) * 100) : null;
  const verdict: ReportExperiment['verdict'] =
    eligible < 4 ? 'not-enough-data' : (adherencePct ?? 0) >= 70 ? 'stuck-with-it' : 'partly';
  let note = 'Keep going for another week to see a pattern.';
  if (verdict === 'not-enough-data') {
    note = 'Not enough logged days this week to tell.';
  } else if (durationDelta != null) {
    note = `Average sleep was ${Math.abs(durationDelta)} minutes ${durationDelta >= 0 ? 'longer' : 'shorter'} than the week before.`;
  }
  return { key: exp.key, title: def?.title ?? exp.key, adherencePct, verdict, note };
}

export function buildWeeklyReport(input: WeeklyReportInput): ReportPayload {
  const { weekStart, profile, logs, events, experiments, checkins, feedback, now } = input;
  const tz = profile.timezone;
  const weekEnd = addLocalDays(weekStart, 6);
  const weekDates = datesInRange(weekStart, weekEnd);
  const weekSet = new Set(weekDates);
  const activeLogs = activeSleepLogs(logs);
  const nights = activeLogs
    .filter((l) => l.kind === 'night' && weekSet.has(l.localDate))
    .sort((a, b) => a.sleepStart.localeCompare(b.sleepStart));
  const naps = activeLogs.filter((l) => l.kind === 'nap' && weekSet.has(l.localDate));
  const nightsLogged = nights.length;
  const napsLogged = naps.length;
  const dataQuality: ReportPayload['dataQuality'] =
    nightsLogged >= 6 ? 'good' : nightsLogged >= 4 ? 'partial' : 'baseline';

  const today = localDateOf(now, tz);
  const nowWeek = localNoon(weekEnd, tz);
  const summary = summarizeRegularity({ logs, profile, now: nowWeek });
  const latency = profile.sleepLatencyMin;

  const nightly = weekDates.map((date) => {
    const dayNights = nights.filter((l) => l.localDate === date);
    const log = dayNights.length > 0 ? dayNights[dayNights.length - 1] : null;
    return {
      localDate: date,
      asleepMin: log ? asleepMinutes(log, latency) : null,
      onWindow: log ? isNightOnWindow(log, profile) : null,
    };
  });

  const baseline: ReportPayload = {
    weekStart,
    weekEnd,
    generatedAt: now.toISOString(),
    dataQuality,
    nightsLogged,
    napsLogged,
    duration: {
      meanMin: summary.durationMeanMin,
      nights7hPlus: nights.filter((l) => asleepMinutes(l, latency) >= 420).length,
      deltaMin: null,
    },
    regularity: {
      sri: null,
      score: null,
      band: 'baseline',
      wakeSdMin: null,
      midpointMeanMin: null,
      socialJetlagMin: null,
      deltaScore: null,
      deltaDurationMin: null,
    },
    remSupport: { score: null, delta: null, parts: null },
    nightly,
    patterns: [],
    experiments: [],
    nextFocus: null,
    companion: {
      state: 'calm',
      headline: REPORT_HEADLINES.baseline,
      body: `Log ${Math.max(0, 4 - nightsLogged)} more ${Math.max(0, 4 - nightsLogged) === 1 ? 'night' : 'nights'} to unlock your full report.`,
    },
  };

  if (dataQuality === 'baseline') {
    const ranked = rankedExperimentKeys({
      profile,
      logs,
      events,
      experiments,
      checkins,
      feedback,
      now: nowWeek,
    });
    return { ...baseline, nextFocus: ranked[0] ?? null };
  }

  // Previous-week comparison: prefer stored previous report; else recompute when it has >= 4 nights.
  const prevWeekEnd = addLocalDays(weekStart, -1);
  const nowPrev = localNoon(prevWeekEnd, tz);
  const prevStart = addLocalDays(prevWeekEnd, -6);
  const prevDates = new Set(datesInRange(prevStart, prevWeekEnd));
  const prevNights = activeLogs.filter((l) => l.kind === 'night' && prevDates.has(l.localDate));
  const prevSummary = summarizeRegularity({ logs, profile, now: nowPrev });
  const prevRem = scoreRemSupport({ profile, logs, events, experiments, checkins, now: nowPrev });

  const meanMin = summary.durationMeanMin;
  const storedPrevMean = input.previousReport?.duration.meanMin ?? null;
  const durationDeltaMin =
    meanMin != null && storedPrevMean != null
      ? meanMin - storedPrevMean
      : prevNights.length >= 4
        ? summary.durationMeanDeltaMin
        : null;

  const prevScore =
    input.previousReport?.regularity.score != null
      ? input.previousReport.regularity.score
      : prevNights.length >= 4
        ? prevSummary.regularityScore
        : null;
  const deltaScore = summary.regularityScore != null && prevScore != null ? summary.regularityScore - prevScore : null;

  const remNow = scoreRemSupport({ profile, logs, events, experiments, checkins, now: nowWeek });
  const prevRemScore =
    input.previousReport?.remSupport.score != null
      ? input.previousReport.remSupport.score
      : prevNights.length >= 4
        ? prevRem.score
        : null;
  const remDelta = remNow.score != null && prevRemScore != null ? remNow.score - prevRemScore : null;

  const patterns: Pattern[] = detectPatterns({
    logs,
    events,
    profile,
    now: nowWeek,
    feedback,
  }).slice(0, 2);

  const experimentRows = experiments
    .filter(
      (exp) =>
        (exp.status === 'active' || exp.status === 'done') &&
        exp.startDate != null &&
        exp.startDate <= weekEnd &&
        (exp.endDate ?? weekEnd) >= weekStart,
    )
    .map((exp) => experimentOutcome(exp, weekDates, profile, logs, checkins, today, durationDeltaMin))
    .sort((a, b) => a.key.localeCompare(b.key));

  const rankedNext = rankedExperimentKeys({
    profile,
    logs,
    events,
    experiments,
    checkins,
    feedback,
    now: nowWeek,
  });
  const nextFocus = (rankedNext[0] ?? null) as ExperimentKey | null;

  let headline: string = REPORT_HEADLINES.steady;
  let state: CompanionState = 'calm';
  if (remDelta != null && remDelta >= 5) {
    headline = REPORT_HEADLINES.steadier;
    state = 'cheering';
  } else if (remDelta != null && remDelta <= -5) {
    headline = REPORT_HEADLINES.wobbly;
  }

  const body =
    dataQuality === 'good'
      ? `You logged ${nightsLogged} of 7 nights. Your sleep midpoint was ${formatClock(summary.midpointMeanMin ?? 0, profile.timeFormat)}.`
      : `${nightsLogged} of 7 nights logged. Treat this report as a sketch.`;

  const band: Band = summary.band;

  return {
    weekStart,
    weekEnd,
    generatedAt: now.toISOString(),
    dataQuality,
    nightsLogged,
    napsLogged,
    duration: {
      meanMin,
      nights7hPlus: nights.filter((l) => asleepMinutes(l, latency) >= 420).length,
      deltaMin: durationDeltaMin,
    },
    regularity: {
      sri: summary.sri,
      score: summary.regularityScore,
      band,
      wakeSdMin: summary.wakeSdMin,
      midpointMeanMin: summary.midpointMeanMin,
      socialJetlagMin: summary.socialJetlagMin,
      deltaScore,
      deltaDurationMin: durationDeltaMin,
    },
    remSupport: {
      score: remNow.score,
      delta: remDelta,
      parts: remNow.parts,
    },
    nightly,
    patterns,
    experiments: experimentRows,
    nextFocus,
    companion: { state, headline, body },
  };
}
