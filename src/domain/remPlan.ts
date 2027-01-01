// REM-support score and plan builder. Plan screen and report import the same functions.

import type {
  DayEvent,
  Experiment,
  ExperimentCheckin,
  ExperimentDef,
  ExperimentKey,
  PatternFeedback,
  Profile,
  SleepLog,
} from './types';
import {
  addLocalDays,
  circularDiffMin,
  daysBetween,
  localClockMin,
  localDateOf,
  wrapClock,
} from './time';
import {
  activeSleepLogs,
  asleepMinutes,
  isNightOnWindowOnAnchor,
  lastNDates,
  summarizeRegularity,
  asleepMinutes as asleepOf,
} from './regularity';
import { detectPatterns } from './patterns';
import { EXPERIMENTS, EXPERIMENT_BY_KEY } from './catalog';

export interface RemScoreParts {
  duration: number;
  regularity: number;
  timing: number;
  substances: number;
  windDown: number;
}

export interface RemSupportScore {
  score: number | null;
  confidence: 'provisional' | 'personalized';
  parts: RemScoreParts | null;
}

export interface ExperimentProgress {
  completedDays: number;
  targetDays: number;
  todayDone: boolean;
  todayAuto: boolean | null;
}

export interface ExperimentWithProgress extends Experiment {
  definition: ExperimentDef;
  progress: ExperimentProgress;
}

export interface RemPlan {
  confidence: 'provisional' | 'personalized';
  active: ExperimentWithProgress[];
  suggestions: ExperimentDef[];
  library: ExperimentDef[];
  nextFocus: ExperimentDef | null;
  score: RemSupportScore;
}

export interface RemPlanInput {
  profile: Profile;
  logs: SleepLog[];
  events: DayEvent[];
  experiments: Experiment[];
  checkins: ExperimentCheckin[];
  feedback: PatternFeedback[];
  now: Date;
}

const WIND_DOWN_KEYS: ExperimentKey[] = ['wind_down_30', 'cool_dark_quiet', 'earlier_meal'];
const AUTO_KEYS: ExperimentKey[] = ['anchor_wake', 'consistent_bed_window', 'nap_guardrail'];
const MAX_ACTIVE = 1; // one focus at a time (ADHD-friendly simplicity)

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function mod(a: number, m: number): number {
  return ((a % m) + m) % m;
}

function meanOrNull(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** Composite REM-support score from its five parts (0-100 each). */
export function composeRemScore(parts: RemScoreParts): number {
  return Math.round(
    0.3 * parts.duration +
      0.25 * parts.regularity +
      0.2 * parts.timing +
      0.15 * parts.substances +
      0.1 * parts.windDown,
  );
}

function windowReliability(
  logs: SleepLog[],
  profile: Profile,
  events: DayEvent[],
  experiments: Experiment[],
  checkins: ExperimentCheckin[],
  now: Date,
): { score: number | null; confidence: 'provisional' | 'personalized'; parts: RemScoreParts | null; summary: ReturnType<typeof summarizeRegularity> } {
  const tz = profile.timezone;
  const today = localDateOf(now, tz);
  const last14 = new Set(lastNDates(today, 14));
  const logsActive = activeSleepLogs(logs);
  const nights14 = logsActive.filter((l) => l.kind === 'night' && last14.has(l.localDate));
  const confidence: 'provisional' | 'personalized' = nights14.length >= 7 ? 'personalized' : 'provisional';

  const summary = summarizeRegularity({ logs, profile, now });
  const dates = lastNDates(today, 7);
  const dateSet = new Set(dates);
  const nights = logsActive
    .filter((l) => l.kind === 'night' && dateSet.has(l.localDate))
    .sort((a, b) => a.sleepStart.localeCompare(b.sleepStart));

  if (nights.length < 3) {
    return { score: null, confidence, parts: null, summary };
  }

  // Duration: 100 inside 7-9 h asleep, linear penalty outside.
  const meanDur = summary.durationMeanMin ?? Math.round(meanOrNull(nights.map((l) => asleepOf(l, profile.sleepLatencyMin))) ?? 0);
  const deficit = Math.max(0, 420 - meanDur, meanDur - 540);
  const durationPart = clamp(100 - (deficit / 30) * 10, 0, 100);

  // Regularity: clamp SRI to 0..100; neutral 60 when unavailable.
  const regularityPart = summary.regularityScore ?? 60;

  // Timing: midpoint proximity (60%) + wake anchor adherence (40%).
  let timingPart = 60;
  if (summary.midpointMeanMin != null) {
    const nightLength = mod(profile.wakeAnchorMin - profile.targetBedtimeMin, 1440);
    const targetMid = wrapClock(profile.targetBedtimeMin + nightLength / 2);
    const midDiff = Math.abs(circularDiffMin(summary.midpointMeanMin, targetMid));
    const midScore = midDiff <= 30 ? 100 : clamp((100 * (180 - midDiff)) / 150, 0, 100);
    const anchorCount = nights.filter((l) => isNightOnWindowOnAnchor(l, profile)).length;
    const anchorPct = (anchorCount / nights.length) * 100;
    timingPart = 0.6 * midScore + 0.4 * anchorPct;
  }

  // Evening substances: qualifying nights with late caffeine or close alcohol.
  const activeEvents = events.filter((e) => !e.deletedAt);
  let qualifyingNights = 0;
  for (const night of nights) {
    const start = new Date(night.sleepStart).getTime();
    const hit = activeEvents.some((e) => {
      const t = new Date(e.occurredAt).getTime();
      if (e.type === 'caffeine') return t >= start - 9 * 3_600_000 && t <= start;
      if (e.type === 'alcohol') return t >= start - 3 * 3_600_000 && t <= start;
      return false;
    });
    if (hit) qualifyingNights++;
  }
  const substancesPart = clamp(100 - 25 * qualifyingNights, 0, 100);

  // Wind-down: check-in adherence for active wind-down experiments, neutral 60 otherwise.
  const activeWind = experiments.filter(
    (e) => e.status === 'active' && WIND_DOWN_KEYS.includes(e.key) && e.startDate,
  );
  let windDownPart = 60;
  if (activeWind.length > 0) {
    const adherances: number[] = [];
    for (const exp of activeWind) {
      const start = exp.startDate!;
      const end = exp.endDate ?? today;
      const eligible = dates.filter((d) => d >= start && d <= end);
      if (eligible.length === 0) continue;
      const done = new Set(
        checkins
          .filter((c) => c.experimentId === exp.id && c.done && eligible.includes(c.localDate))
          .map((c) => c.localDate),
      );
      adherances.push((done.size / eligible.length) * 100);
    }
    if (adherances.length > 0) windDownPart = meanOrNull(adherances) ?? 60;
  }

  const parts: RemScoreParts = {
    duration: round2(durationPart),
    regularity: round2(regularityPart),
    timing: round2(timingPart),
    substances: round2(substancesPart),
    windDown: round2(windDownPart),
  };
  const score = composeRemScore({
    duration: durationPart,
    regularity: regularityPart,
    timing: timingPart,
    substances: substancesPart,
    windDown: windDownPart,
  });

  return { score, confidence, parts, summary };
}

export function scoreRemSupport(input: {
  profile: Profile;
  logs: SleepLog[];
  events: DayEvent[];
  experiments?: Experiment[];
  checkins?: ExperimentCheckin[];
  now: Date;
}): RemSupportScore {
  const { score, confidence, parts } = windowReliability(
    input.logs,
    input.profile,
    input.events,
    input.experiments ?? [],
    input.checkins ?? [],
    input.now,
  );
  return { score, confidence, parts };
}

/** Whether an auto-measured experiment held on a given local date. Null when not eligible. */
export function autoExperimentHeld(
  key: ExperimentKey,
  profile: Pick<Profile, 'timezone' | 'wakeAnchorMin' | 'targetBedtimeMin'>,
  logs: SleepLog[],
  date: string,
): boolean | null {
  const active = activeSleepLogs(logs);
  const tz = profile.timezone;
  if (key === 'anchor_wake') {
    const nights = active.filter((l) => l.kind === 'night' && l.localDate === date);
    if (nights.length === 0) return null;
    return nights.every((l) => isNightOnWindowOnAnchor(l, profile));
  }
  if (key === 'consistent_bed_window') {
    const nights = active.filter((l) => l.kind === 'night' && l.localDate === date);
    if (nights.length === 0) return null;
    return nights.every((l) => {
      const startClock = localClockMin(new Date(l.sleepStart), tz);
      const diff = circularDiffMin(startClock, profile.targetBedtimeMin);
      return diff >= -15 && diff <= 30;
    });
  }
  if (key === 'nap_guardrail') {
    const naps = active.filter((l) => l.kind === 'nap' && l.localDate === date);
    if (naps.length === 0) return null;
    return naps.every((nap) => {
      const start = new Date(nap.sleepStart).getTime();
      const end = new Date(nap.wakeTime).getTime();
      const dur = Math.round((end - start) / 60_000);
      if (dur <= 20) return true;
      const endClock = localClockMin(new Date(end), tz);
      return circularDiffMin(profile.targetBedtimeMin, endClock) >= 240;
    });
  }
  return null;
}

export function isAutoMeasured(key: ExperimentKey): boolean {
  return AUTO_KEYS.includes(key);
}

export function progressForExperiment(
  exp: Experiment,
  profile: Profile,
  logs: SleepLog[],
  checkins: ExperimentCheckin[],
  today: string,
): ExperimentProgress {
  const targetDays = 7;
  if (!exp.startDate) return { completedDays: 0, targetDays, todayDone: false, todayAuto: isAutoMeasured(exp.key) ? false : null };
  const end = exp.endDate && exp.endDate < today ? exp.endDate : today;
  const dates: string[] = [];
  let cursor = exp.startDate;
  let guard = 0;
  while (cursor <= end && guard < 60) {
    dates.push(cursor);
    cursor = addLocalDays(cursor, 1);
    guard++;
  }
  if (isAutoMeasured(exp.key)) {
    const held = dates
      .map((d) => autoExperimentHeld(exp.key, profile, logs, d))
      .filter((v): v is boolean => v !== null);
    return {
      completedDays: held.filter(Boolean).length,
      targetDays,
      todayDone: exp.startDate <= today && autoExperimentHeld(exp.key, profile, logs, today) === true,
      todayAuto: true,
    };
  }
  const doneDates = new Set(
    checkins.filter((c) => c.experimentId === exp.id && c.done && c.localDate >= exp.startDate!).map((c) => c.localDate),
  );
  const completedDays = dates.filter((d) => doneDates.has(d)).length;
  return {
    completedDays,
    targetDays,
    todayDone: doneDates.has(today),
    todayAuto: null,
  };
}

export interface RankedInput {
  profile: Profile;
  logs: SleepLog[];
  events: DayEvent[];
  experiments: Experiment[];
  checkins: ExperimentCheckin[];
  feedback: PatternFeedback[];
  now: Date;
}

/** Ordered experiment keys suggested for the user, excluding active and recently done/dismissed. */
export function rankedExperimentKeys(input: RankedInput): ExperimentKey[] {
  const { profile, logs, events, experiments, feedback, now } = input;
  const tz = profile.timezone;
  const today = localDateOf(now, tz);
  const summary = summarizeRegularity({ logs, profile, now });
  const patterns = detectPatterns({ logs, events, profile, now, feedback });
  const patKinds = new Set(patterns.map((p) => p.kind));
  const onb = profile.onboardingAnswers;

  const excluded = new Set<ExperimentKey>();
  for (const exp of experiments) {
    if (exp.status === 'active' || exp.status === 'suggested') excluded.add(exp.key);
    else if (exp.status === 'done') {
      const ref = exp.endDate ?? exp.startDate ?? localDateOf(new Date(exp.updatedAt), tz);
      if (daysBetween(ref, today) <= 21) excluded.add(exp.key);
    } else if (exp.status === 'dismissed') {
      const ref = localDateOf(new Date(exp.updatedAt), tz);
      if (daysBetween(ref, today) <= 60) excluded.add(exp.key);
    }
  }

  const ranked: ExperimentKey[] = [];
  const add = (key: ExperimentKey) => {
    if (!excluded.has(key) && !ranked.includes(key)) ranked.push(key);
  };

  const last7 = new Set(lastNDates(today, 7));
  const nights7 = activeSleepLogs(logs).filter((l) => l.kind === 'night' && last7.has(l.localDate));
  const qualityValues = nights7.map((l) => l.quality).filter((q): q is 1 | 2 | 3 | 4 | 5 => q != null);
  const qualityMean = meanOrNull(qualityValues);

  const habits = onb?.habits ?? [];
  const ub = onb?.usualBedtimeMin ?? null;
  const uw = onb?.usualWakeMin ?? null;
  const lateBedtime = ub != null && ub > 30 && ub < 720; // after 00:30
  const lateWake = uw != null && uw > 540 && uw < 720; // after 09:00
  const screensInBed = habits.includes('screens_in_bed');

  if (
    summary.nightsLogged < 4 ||
    (summary.wakeSdMin != null && summary.wakeSdMin > 30) ||
    patKinds.has('wake_drift') ||
    patKinds.has('weekend_shift') ||
    patKinds.has('short_sleep_streak')
  ) {
    add('anchor_wake');
  }
  if ((summary.adherencePct != null && summary.adherencePct < 70) || patKinds.has('late_onset')) {
    add('consistent_bed_window');
  }
  if (profile.chronotype === 'late' || lateBedtime || lateWake) {
    add('morning_light');
  } else if (screensInBed || onb?.sleepiness === 'often') {
    add('wind_down_30');
  }
  if (onb?.lastCaffeineMin != null) {
    const diff = circularDiffMin(profile.targetBedtimeMin, onb.lastCaffeineMin);
    if (diff > 0 && diff <= 540) add('caffeine_cutoff');
  }
  if ((onb?.caffeineCups ?? 0) >= 2 || patKinds.has('late_caffeine')) add('caffeine_cutoff');
  if ((onb?.alcoholNightsPerWeek ?? 0) >= 2 || patKinds.has('evening_alcohol')) add('alcohol_free');
  if (patKinds.has('late_nap') || patKinds.has('long_nap')) add('nap_guardrail');
  if (screensInBed || (qualityMean != null && qualityMean <= 3)) add('wind_down_30');
  if (habits.includes('late_meals')) add('earlier_meal');
  add('morning_light');
  add('cool_dark_quiet');

  return ranked;
}

export function buildRemPlan(input: RemPlanInput): RemPlan {
  const { profile, logs, events, experiments, checkins, now } = input;
  const tz = profile.timezone;
  const today = localDateOf(now, tz);
  const { score, confidence } = windowReliability(logs, profile, events, experiments, checkins, now);

  const active = experiments
    .filter((e) => e.status === 'active')
    .sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''))
    .slice(0, MAX_ACTIVE)
    .map((e) => ({
      ...e,
      definition: EXPERIMENT_BY_KEY[e.key],
      progress: progressForExperiment(e, profile, logs, checkins, today),
    }));

  const keys = rankedExperimentKeys(input);
  const suggestions = keys.map((k) => EXPERIMENT_BY_KEY[k]).filter((d): d is ExperimentDef => Boolean(d));

  return {
    confidence,
    active,
    suggestions,
    library: EXPERIMENTS,
    nextFocus: suggestions[0] ?? null,
    score: { score, confidence, parts: score == null ? null : scoreRemSupport({ profile, logs, events, experiments, checkins, now }).parts },
  };
}

export { asleepMinutes };
