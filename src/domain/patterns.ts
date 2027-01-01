// Unusual patterns: 12 deterministic, explainable rules. One deep module; no UI rule code.

import type {
  DayEvent,
  ExperimentKey,
  Pattern,
  PatternFeedback,
  PatternKind,
  PatternSeverity,
  Profile,
  SleepLog,
} from './types';
import {
  addLocalDays,
  circularDiffMin,
  circularMean,
  circularMedian,
  daysBetween,
  formatClock,
  formatDuration,
  localClockMin,
  localDateOf,
  weekdayOf,
} from './time';
import {
  activeSleepLogs,
  asleepMinutes,
  inBedMinutes,
  lastNDates,
} from './regularity';

export type PatternProfile = Pick<
  Profile,
  | 'timezone'
  | 'wakeAnchorMin'
  | 'targetBedtimeMin'
  | 'sleepLatencyMin'
  | 'timeFormat'
  | 'onboardingCompletedAt'
>;

export interface PatternInput {
  logs: SleepLog[];
  events: DayEvent[];
  profile: PatternProfile;
  now: Date;
  feedback?: PatternFeedback[];
}

const SEVERITY_RANK: Record<PatternSeverity, number> = { info: 1, notice: 2, flag: 3 };

interface Draft {
  kind: PatternKind;
  severity: PatternSeverity;
  title: string;
  evidence: string;
  suggestion: string;
  date: string;
  count: number;
  experimentKey: ExperimentKey | null;
}

function middleClock(log: SleepLog, tz: string): number {
  const s = new Date(log.sleepStart).getTime();
  const e = new Date(log.wakeTime).getTime();
  return localClockMin(new Date((s + e) / 2), tz);
}

export function detectPatterns(input: PatternInput): Pattern[] {
  const { profile, now, feedback = [] } = input;
  const tz = profile.timezone;
  const fmt = profile.timeFormat;
  const today = localDateOf(now, tz);
  const dates = lastNDates(today, 7);
  const dateSet = new Set(dates);
  const logs = activeSleepLogs(input.logs);

  const nights = logs
    .filter((l) => l.kind === 'night' && dateSet.has(l.localDate))
    .sort((a, b) => a.sleepStart.localeCompare(b.sleepStart));
  const naps = logs
    .filter((l) => l.kind === 'nap' && dateSet.has(l.localDate))
    .sort((a, b) => a.sleepStart.localeCompare(b.sleepStart));
  const events = input.events.filter((e) => !e.deletedAt && dateSet.has(e.localDate));

  const drafts = new Map<PatternKind, Draft>();
  const add = (d: Draft) => {
    const existing = drafts.get(d.kind);
    if (!existing || d.date >= existing.date) drafts.set(d.kind, d);
  };

  const asleepOf = (l: SleepLog) => asleepMinutes(l, profile.sleepLatencyMin);
  const latestNight = nights.length > 0 ? nights[nights.length - 1] : null;

  // 1. short_night
  if (latestNight && asleepOf(latestNight) < 360) {
    add({
      kind: 'short_night',
      severity: 'notice',
      title: 'Short night',
      evidence: `Last night you slept about ${formatDuration(asleepOf(latestNight))}.`,
      suggestion: 'Protect your window tonight if you can, and keep your wake anchor.',
      date: latestNight.localDate,
      count: 1,
      experimentKey: 'consistent_bed_window',
    });
  }

  // 2. short_sleep_streak
  const shortDates = new Set(
    nights.filter((l) => asleepOf(l) < 390).map((l) => l.localDate),
  );
  let bestRun: string[] = [];
  let currentRun: string[] = [];
  for (const l of nights) {
    if (!shortDates.has(l.localDate)) continue;
    if (currentRun.length > 0 && addLocalDays(currentRun[currentRun.length - 1], 1) === l.localDate) {
      currentRun.push(l.localDate);
    } else {
      currentRun = [l.localDate];
    }
    if (currentRun.length > bestRun.length || (currentRun.length === bestRun.length && currentRun[0] > bestRun[0])) {
      bestRun = [...currentRun];
    }
  }
  if (bestRun.length >= 2) {
    const lastDate = bestRun[bestRun.length - 1];
    const lastNight = nights.filter((l) => l.localDate === lastDate).pop()!;
    add({
      kind: 'short_sleep_streak',
      severity: 'flag',
      title: 'Two short nights in a row',
      evidence: `${bestRun.length} nights in a row under 6 h 30 m (most recently about ${formatDuration(asleepOf(lastNight))}).`,
      suggestion: 'Two short nights in a row. Make lights-out the focus for the next few nights.',
      date: lastDate,
      count: bestRun.length,
      experimentKey: 'anchor_wake',
    });
  }

  // 3. long_night
  if (latestNight && asleepOf(latestNight) > 600) {
    add({
      kind: 'long_night',
      severity: 'info',
      title: 'Long night',
      evidence: `Last night you slept about ${formatDuration(asleepOf(latestNight))}.`,
      suggestion: 'A long night after short sleep is normal. If this repeats for weeks, mention it to a clinician.',
      date: latestNight.localDate,
      count: 1,
      experimentKey: null,
    });
  }

  // 4. late_onset
  if (nights.length >= 4) {
    const medianStart = circularMedian(nights.map((l) => localClockMin(new Date(l.sleepStart), tz)));
    const offenders = nights.filter((l) => {
      const startClock = localClockMin(new Date(l.sleepStart), tz);
      return Math.abs(circularDiffMin(startClock, medianStart)) > 120;
    });
    if (offenders.length > 0) {
      const latest = offenders[offenders.length - 1];
      const signed = circularDiffMin(localClockMin(new Date(latest.sleepStart), tz), medianStart);
      add({
        kind: 'late_onset',
        severity: offenders.length >= 2 ? 'notice' : 'info',
        title: signed > 0 ? 'Bedtime drifted later' : 'Bedtime drifted earlier',
        evidence: `${offenders.length} of the last 7 nights started more than 2 hours from your 7-night median of ${formatClock(medianStart, fmt)}.`,
        suggestion: 'Pick a lights-out alarm 15 minutes before your target bedtime.',
        date: latest.localDate,
        count: offenders.length,
        experimentKey: 'consistent_bed_window',
      });
    }
  }

  // 5. wake_drift
  const wakeOffenders = nights.filter((l) => {
    const wakeClock = localClockMin(new Date(l.wakeTime), tz);
    return Math.abs(circularDiffMin(wakeClock, profile.wakeAnchorMin)) > 90;
  });
  if (wakeOffenders.length > 0) {
    const latest = wakeOffenders[wakeOffenders.length - 1];
    add({
      kind: 'wake_drift',
      severity: wakeOffenders.length >= 2 ? 'notice' : 'info',
      title: 'Wake time drifted',
      evidence: `${wakeOffenders.length} of the last 7 wake times were more than 90 minutes from your ${formatClock(profile.wakeAnchorMin, fmt)} anchor.`,
      suggestion: 'Aim to be awake within 30 minutes of your anchor, including weekends.',
      date: latest.localDate,
      count: wakeOffenders.length,
      experimentKey: 'anchor_wake',
    });
  }

  // 6. late_caffeine (within 9 hours before a logged night's sleep start)
  const caffeineMatches: DayEvent[] = [];
  for (const event of events) {
    if (event.type !== 'caffeine') continue;
    const t = new Date(event.occurredAt).getTime();
    for (const night of nights) {
      const start = new Date(night.sleepStart).getTime();
      if (t >= start - 9 * 3_600_000 && t <= start) {
        caffeineMatches.push(event);
        break;
      }
    }
  }
  if (caffeineMatches.length > 0) {
    const latest = caffeineMatches.reduce((a, b) => (a.occurredAt >= b.occurredAt ? a : b));
    add({
      kind: 'late_caffeine',
      severity: caffeineMatches.length >= 2 ? 'notice' : 'info',
      title: 'Late caffeine',
      evidence: `${caffeineMatches.length} caffeinated ${caffeineMatches.length === 1 ? 'drink was' : 'drinks were'} logged within 9 hours of bedtime this week.`,
      suggestion: 'Move your last caffeine earlier, ideally before your calculated cutoff.',
      date: latest.localDate,
      count: caffeineMatches.length,
      experimentKey: 'caffeine_cutoff',
    });
  }

  // 7. evening_alcohol (within 3 hours before sleep start)
  const alcoholMatches: DayEvent[] = [];
  for (const event of events) {
    if (event.type !== 'alcohol') continue;
    const t = new Date(event.occurredAt).getTime();
    for (const night of nights) {
      const start = new Date(night.sleepStart).getTime();
      if (t >= start - 3 * 3_600_000 && t <= start) {
        alcoholMatches.push(event);
        break;
      }
    }
  }
  if (alcoholMatches.length > 0) {
    const latest = alcoholMatches.reduce((a, b) => (a.occurredAt >= b.occurredAt ? a : b));
    add({
      kind: 'evening_alcohol',
      severity: alcoholMatches.length >= 2 ? 'notice' : 'info',
      title: 'Alcohol close to bedtime',
      evidence: `${alcoholMatches.length} alcoholic ${alcoholMatches.length === 1 ? 'drink was' : 'drinks were'} logged within 3 hours of bedtime this week.`,
      suggestion: 'Keep alcohol at least 3 hours from bedtime. It suppresses REM early in the night.',
      date: latest.localDate,
      count: alcoholMatches.length,
      experimentKey: 'alcohol_free',
    });
  }

  // 8. late_nap
  const lateNaps = naps.filter((nap) => {
    const endClock = localClockMin(new Date(nap.wakeTime), tz);
    const diff = circularDiffMin(profile.targetBedtimeMin, endClock);
    const duration = inBedMinutes(nap);
    return (diff > 0 && diff <= 240) || (diff > 0 && diff <= 360 && duration > 30);
  });
  if (lateNaps.length > 0) {
    const latest = lateNaps[lateNaps.length - 1];
    const endClock = localClockMin(new Date(latest.wakeTime), tz);
    const diff = circularDiffMin(profile.targetBedtimeMin, endClock);
    add({
      kind: 'late_nap',
      severity: 'notice',
      title: 'Late nap',
      evidence: `A ${formatDuration(inBedMinutes(latest))} nap ended at ${formatClock(endClock, fmt)}, within ${diff <= 240 ? 4 : 6} hours of your ${formatClock(profile.targetBedtimeMin, fmt)} target bedtime.`,
      suggestion: 'Keep naps short, or finish a full cycle at least 4 hours before bedtime.',
      date: latest.localDate,
      count: lateNaps.length,
      experimentKey: 'nap_guardrail',
    });
  }

  // 9. long_nap
  const longNaps = naps.filter((nap) => {
    const startClock = localClockMin(new Date(nap.sleepStart), tz);
    return inBedMinutes(nap) >= 60 && startClock >= 14 * 60;
  });
  if (longNaps.length > 0) {
    const latest = longNaps[longNaps.length - 1];
    const startClock = localClockMin(new Date(latest.sleepStart), tz);
    add({
      kind: 'long_nap',
      severity: 'info',
      title: 'Long afternoon nap',
      evidence: `A ${formatDuration(inBedMinutes(latest))} nap started at ${formatClock(startClock, fmt)}.`,
      suggestion: 'Long afternoon naps can make bedtime harder. Try a 20-minute reset.',
      date: latest.localDate,
      count: longNaps.length,
      experimentKey: 'nap_guardrail',
    });
  }

  // 10. missing_logs
  if (profile.onboardingCompletedAt) {
    const onboardDate = localDateOf(new Date(profile.onboardingCompletedAt), tz);
    if (daysBetween(onboardDate, today) >= 2) {
      const loggedDates = new Set(logs.map((l) => l.localDate));
      const last3 = [today, addLocalDays(today, -1), addLocalDays(today, -2)];
      const missing = last3.filter((d) => !loggedDates.has(d)).length;
      if (missing >= 2) {
        add({
          kind: 'missing_logs',
          severity: 'info',
          title: 'Logs are missing',
          evidence: `${missing} of the last 3 days have no sleep log.`,
          suggestion: 'Log when you wake up, even after a rough night. It keeps your baseline accurate.',
          date: today,
          count: missing,
          experimentKey: null,
        });
      }
    }
  }

  // 11. weekend_shift
  const weekend: SleepLog[] = [];
  const weekday: SleepLog[] = [];
  for (const l of nights) {
    const wd = weekdayOf(l.localDate);
    if (wd === 0 || wd === 6) weekend.push(l);
    else weekday.push(l);
  }
  if (weekend.length >= 2 && weekday.length >= 2) {
    const weekendMean = circularMean(weekend.map((l) => middleClock(l, tz)));
    const weekdayMean = circularMean(weekday.map((l) => middleClock(l, tz)));
    const signed = circularDiffMin(weekendMean, weekdayMean);
    if (Math.abs(signed) >= 60) {
      const latestWeekend = weekend[weekend.length - 1];
      add({
        kind: 'weekend_shift',
        severity: 'notice',
        title: 'Weekend shift',
        evidence: `Weekend sleep midpoint is ${Math.round(Math.abs(signed))} minutes ${signed >= 0 ? 'later' : 'earlier'} than weekdays.`,
        suggestion: 'Keep your wake anchor within 30 minutes on weekends.',
        date: latestWeekend.localDate,
        count: weekend.length,
        experimentKey: 'anchor_wake',
      });
    }
  }

  // 12. shift_pattern
  const lateStarters = nights.filter((l) => {
    const startClock = localClockMin(new Date(l.sleepStart), tz);
    return (startClock >= 0 && startClock < 720) || circularDiffMin(startClock, profile.targetBedtimeMin) > 90;
  });
  if (lateStarters.length >= 3) {
    const latest = lateStarters[lateStarters.length - 1];
    add({
      kind: 'shift_pattern',
      severity: 'info',
      title: 'Later sleep timing this week',
      evidence: `${lateStarters.length} of the last 7 nights started after midnight or more than 90 minutes after your target bedtime.`,
      suggestion: 'If your schedule allows, set an anchor wake time and keep bedtime close to your window.',
      date: latest.localDate,
      count: lateStarters.length,
      experimentKey: 'anchor_wake',
    });
  }

  // Feedback: dismissal hides a kind for 14 days; confirmation collapses the card.
  const latestFeedback = new Map<PatternKind, PatternFeedback>();
  for (const fb of feedback) {
    const prev = latestFeedback.get(fb.kind);
    if (!prev || fb.localDate >= prev.localDate) latestFeedback.set(fb.kind, fb);
  }

  const patterns: Pattern[] = [];
  for (const d of drafts.values()) {
    const fb = latestFeedback.get(d.kind);
    let confirmed = false;
    if (fb) {
      const age = daysBetween(fb.localDate, today);
      if (fb.status === 'dismissed' && age >= 0 && age < 14) continue;
      if (fb.status === 'confirmed' && age >= 0 && age <= 30) confirmed = true;
    }
    patterns.push({ ...d, confirmed });
  }

  patterns.sort((a, b) => {
    const s = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (s !== 0) return s;
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.kind.localeCompare(b.kind);
  });
  return patterns;
}
