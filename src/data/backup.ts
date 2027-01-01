// Backup/restore: one deep module hides file format, validation, replace/merge semantics.

import { z } from 'zod';
import type {
  DayEvent,
  Experiment,
  ExperimentCheckin,
  MetaState,
  PatternFeedback,
  Profile,
  SleepLog,
  WeeklyReportRow,
} from '../domain/types';
import type { BackupData, ImportCounts, SomniaStore } from './store';

export const BACKUP_APP = 'somnia';
export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_MAX_BYTES = 20 * 1024 * 1024;

export const BACKUP_ERROR_MESSAGE =
  "That file isn't a Somnia backup, or it's from a newer version.";

export interface BackupFile {
  app: 'somnia';
  schemaVersion: 1;
  exportedAt: string;
  data: BackupData;
}

export interface BackupSummary {
  profile: number;
  sleepLogs: number;
  dayEvents: number;
  experiments: number;
  checkins: number;
  patternFeedback: number;
  reports: number;
  total: number;
}

export type ParseBackupResult =
  | { ok: true; file: BackupFile; summary: BackupSummary }
  | { ok: false; code: 'invalid' | 'newer-version'; message: string };

export interface ImportResult extends ImportCounts {
  mode: 'replace' | 'merge';
}

const isoTimestamp = z.string().min(1).max(40);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const onboardingSchema = z
  .object({
    usualBedtimeMin: z.number().min(0).max(1439).nullable(),
    usualWakeMin: z.number().min(0).max(1439).nullable(),
    freeDayWakeMin: z.number().min(0).max(1439).nullable(),
    latencyChoice: z.enum(['<10', '10-20', '20-40', '40+']).nullable(),
    sleepNeedMin: z.number().min(420).max(540).nullable(),
    caffeineCups: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).nullable(),
    lastCaffeineMin: z.number().min(0).max(1439).nullable(),
    alcoholNightsPerWeek: z.number().min(0).max(7).nullable(),
    habits: z.array(z.enum(['screens_in_bed', 'late_meals', 'rotating_shifts', 'none'])),
    sleepiness: z.enum(['rarely', 'sometimes', 'often']).nullable(),
    fellAsleepDrivingOrWorking: z.boolean().nullable(),
    snoringOrGasping: z.enum(['no', 'yes', 'unsure']).nullable(),
    noticedBreathingPauses: z.enum(['no', 'yes', 'unsure']).nullable(),
    goals: z.array(z.enum(['alertness', 'regularity', 'quality', 'shifts', 'understanding'])),
    ageBand: z.enum(['18-24', '25-44', '45-64', '65+', 'under-18']).nullable(),
  })
  .passthrough();

const profileSchema = z.object({
  id: z.literal('local'),
  displayName: z.string().max(60).nullable(),
  companionName: z.string().max(24).nullable(),
  timezone: z.string().min(1).max(64),
  wakeAnchorMin: z.number().int().min(0).max(1439),
  targetBedtimeMin: z.number().int().min(0).max(1439),
  preferredCycles: z.union([z.literal(4), z.literal(5), z.literal(6)]),
  sleepLatencyMin: z.union([z.literal(5), z.literal(15), z.literal(30), z.literal(45)]),
  sleepNeedMin: z.number().int().min(420).max(540),
  chronotype: z.enum(['early', 'intermediate', 'late']).nullable(),
  timeFormat: z.enum(['12h', '24h']),
  temperatureUnit: z.enum(['C', 'F']),
  flags: z.array(z.enum(['snoring_gasping', 'breathing_pauses', 'sleepy_driving_working', 'frequent_sleepiness'])),
  flagsAcknowledgedAt: isoTimestamp.nullable(),
  onboardingAnswers: onboardingSchema.nullable(),
  onboardingCompletedAt: isoTimestamp.nullable(),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const sleepLogSchema = z
  .object({
    id: z.string().min(1).max(80),
    kind: z.enum(['night', 'nap']),
    sleepStart: isoTimestamp,
    wakeTime: isoTimestamp,
    localDate: isoDate,
    timezone: z.string().min(1).max(64),
    quality: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).nullable(),
    awakenings: z.number().int().min(0).max(30).nullable(),
    note: z.string().max(140).nullable(),
    createdAt: isoTimestamp,
    updatedAt: isoTimestamp,
    deletedAt: isoTimestamp.nullable(),
  })
  .refine((log) => new Date(log.wakeTime).getTime() > new Date(log.sleepStart).getTime(), {
    message: 'wakeTime must be after sleepStart',
  });

const dayEventSchema = z.object({
  id: z.string().min(1).max(80),
  occurredAt: isoTimestamp,
  localDate: isoDate,
  timezone: z.string().min(1).max(64),
  type: z.enum(['caffeine', 'alcohol', 'exercise', 'screen', 'meal', 'stress', 'travel', 'illness', 'shift', 'other']),
  amount: z.string().max(40).nullable(),
  note: z.string().max(100).nullable(),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
  deletedAt: isoTimestamp.nullable(),
});

const experimentSchema = z.object({
  id: z.string().min(1).max(80),
  key: z.enum([
    'anchor_wake',
    'morning_light',
    'caffeine_cutoff',
    'alcohol_free',
    'wind_down_30',
    'nap_guardrail',
    'consistent_bed_window',
    'cool_dark_quiet',
    'earlier_meal',
  ]),
  status: z.enum(['suggested', 'active', 'done', 'dismissed']),
  startDate: isoDate.nullable(),
  endDate: isoDate.nullable(),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const checkinSchema = z.object({
  id: z.string().min(1).max(80),
  experimentId: z.string().min(1).max(80),
  localDate: isoDate,
  done: z.boolean(),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const patternFeedbackSchema = z.object({
  id: z.string().min(1).max(80),
  kind: z.enum([
    'short_night',
    'short_sleep_streak',
    'long_night',
    'late_onset',
    'wake_drift',
    'late_caffeine',
    'evening_alcohol',
    'late_nap',
    'long_nap',
    'missing_logs',
    'weekend_shift',
    'shift_pattern',
  ]),
  localDate: isoDate,
  status: z.enum(['confirmed', 'dismissed']),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const reportSchema = z
  .object({
    id: z.string().min(1).max(80),
    weekStart: isoDate,
    payload: z
      .object({
        weekStart: isoDate,
        weekEnd: isoDate,
        generatedAt: isoTimestamp,
      })
      .passthrough(),
    generatedAt: isoTimestamp,
    updatedAt: isoTimestamp,
  })
  .passthrough();

const metaSchema = z.object({
  lastBackupAt: isoTimestamp.nullable(),
  lastReadReportWeek: isoDate.nullable(),
  installCardDismissed: z.boolean(),
});

const backupSchema = z.object({
  app: z.literal('somnia'),
  schemaVersion: z.literal(1),
  exportedAt: isoTimestamp,
  data: z.object({
    profile: profileSchema,
    sleepLogs: z.array(sleepLogSchema),
    dayEvents: z.array(dayEventSchema),
    experiments: z.array(experimentSchema),
    checkins: z.array(checkinSchema),
    patternFeedback: z.array(patternFeedbackSchema),
    reports: z.array(reportSchema),
    meta: metaSchema,
  }),
});

function hasDuplicateIds(rows: Array<{ id: string }>): boolean {
  return new Set(rows.map((r) => r.id)).size !== rows.length;
}

export function summarizeBackup(data: BackupData): BackupSummary {
  const summary = {
    profile: 1,
    sleepLogs: data.sleepLogs.length,
    dayEvents: data.dayEvents.length,
    experiments: data.experiments.length,
    checkins: data.checkins.length,
    patternFeedback: data.patternFeedback.length,
    reports: data.reports.length,
    total: 0,
  };
  summary.total =
    summary.profile +
    summary.sleepLogs +
    summary.dayEvents +
    summary.experiments +
    summary.checkins +
    summary.patternFeedback +
    summary.reports;
  return summary;
}

/** Read all records from the store and build a backup file (sets lastBackupAt on success). */
export async function createBackupFile(store: SomniaStore, now: Date): Promise<BackupFile> {
  const exportedAt = now.toISOString();
  const profile = await store.getProfile();
  if (!profile) throw new Error('No profile to back up');
  const data: BackupData = {
    profile,
    sleepLogs: await store.listSleepLogs(),
    dayEvents: await store.listDayEvents(),
    experiments: await store.listExperiments(),
    checkins: await store.listCheckins(),
    patternFeedback: await store.listPatternFeedback(),
    reports: await store.listReports(),
    meta: {
      lastBackupAt: exportedAt,
      lastReadReportWeek: await store.getMeta('lastReadReportWeek'),
      installCardDismissed: await store.getMeta('installCardDismissed'),
    },
  };
  await store.setMeta('lastBackupAt', exportedAt);
  return { app: BACKUP_APP, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt, data };
}

export function serializeBackup(file: BackupFile): string {
  return JSON.stringify(file, null, 2);
}

const invalid = (code: 'invalid' | 'newer-version'): ParseBackupResult => ({
  ok: false,
  code,
  message: BACKUP_ERROR_MESSAGE,
});

export function parseBackup(text: string): ParseBackupResult {
  if (typeof text !== 'string' || text.length > BACKUP_MAX_BYTES) return invalid('invalid');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return invalid('invalid');
  }
  if (raw == null || typeof raw !== 'object') return invalid('invalid');
  const obj = raw as Record<string, unknown>;
  if (obj.app !== BACKUP_APP) return invalid('invalid');
  if (typeof obj.schemaVersion === 'number' && obj.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return invalid('newer-version');
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) return invalid('invalid');
  const file = parsed.data as unknown as BackupFile;
  const data = file.data;
  if (
    hasDuplicateIds(data.sleepLogs) ||
    hasDuplicateIds(data.dayEvents) ||
    hasDuplicateIds(data.experiments) ||
    hasDuplicateIds(data.checkins) ||
    hasDuplicateIds(data.patternFeedback) ||
    hasDuplicateIds(data.reports)
  ) {
    return invalid('invalid');
  }
  return { ok: true, file, summary: summarizeBackup(data), };
}

export async function applyBackup(
  store: SomniaStore,
  file: BackupFile,
  mode: 'replace' | 'merge',
): Promise<ImportResult> {
  if (mode === 'replace') {
    const counts = await store.replaceAll(file.data);
    return { ...counts, mode };
  }
  const counts = await store.mergeAll(file.data);
  return { ...counts, mode };
}

export const BACKUP_META_KEYS: Array<keyof Pick<MetaState, 'lastBackupAt' | 'lastReadReportWeek' | 'installCardDismissed'>> = [
  'lastBackupAt',
  'lastReadReportWeek',
  'installCardDismissed',
];

export type { DayEvent, Experiment, ExperimentCheckin, PatternFeedback, Profile, SleepLog, WeeklyReportRow };
