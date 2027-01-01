// Ensures the latest complete weekly report exists. Idempotent, one in-flight per store.

import { buildWeeklyReport, latestCompleteWeek, reportIdFor } from '../domain/weeklyReport';
import type { WeeklyReportRow } from '../domain/types';
import { addLocalDays } from '../domain/time';
import type { SomniaStore } from './store';

export interface EnsureReportResult {
  created: boolean;
  weekStart: string | null;
}

const inFlight = new WeakMap<SomniaStore, Promise<EnsureReportResult>>();

export function ensureLatestReport(store: SomniaStore, now: Date): Promise<EnsureReportResult> {
  const existing = inFlight.get(store);
  if (existing) return existing;
  const run = runEnsure(store, now).finally(() => inFlight.delete(store));
  inFlight.set(store, run);
  return run;
}

async function runEnsure(store: SomniaStore, now: Date): Promise<EnsureReportResult> {
  const profile = await store.getProfile();
  if (!profile || !profile.onboardingCompletedAt) return { created: false, weekStart: null };

  const { weekStart } = latestCompleteWeek(now, profile.timezone);
  const already = await store.getReport(weekStart);
  if (already) return { created: false, weekStart };

  const [logs, events, experiments, checkins, feedback, reports] = await Promise.all([
    store.listSleepLogs(),
    store.listDayEvents(),
    store.listExperiments(),
    store.listCheckins(),
    store.listPatternFeedback(),
    store.listReports(),
  ]);
  const prevWeekStart = addLocalDays(weekStart, -7);
  const previousReport = reports.find((r) => r.weekStart === prevWeekStart)?.payload ?? null;

  const payload = buildWeeklyReport({
    weekStart,
    profile,
    logs,
    events,
    experiments,
    checkins,
    feedback,
    previousReport,
    now,
  });

  const row: WeeklyReportRow = {
    id: reportIdFor(weekStart),
    weekStart,
    payload,
    generatedAt: payload.generatedAt,
    updatedAt: payload.generatedAt,
  };
  await store.saveReport(row);
  return { created: true, weekStart };
}
