// The SomniaStore seam. Two real adapters: DexieStore (browser) and MemoryStore (tests).
// The interface is the test surface; callers never know which adapter they talk to.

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

export interface BackupData {
  profile: Profile;
  sleepLogs: SleepLog[];
  dayEvents: DayEvent[];
  experiments: Experiment[];
  checkins: ExperimentCheckin[];
  patternFeedback: PatternFeedback[];
  reports: WeeklyReportRow[];
  meta: Pick<MetaState, 'lastBackupAt' | 'lastReadReportWeek' | 'installCardDismissed'>;
}

export type BackupMetaKey = keyof BackupData['meta'];

export interface ImportCounts {
  added: number;
  updated: number;
  skipped: number;
}

export const DEFAULT_META: MetaState = {
  openSession: null,
  lastBackupAt: null,
  backupReminderSnoozedUntil: null,
  lastReadReportWeek: null,
  installCardDismissed: false,
  schemaVersion: 1,
};

export class StorageError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'StorageError';
    this.cause = cause;
  }
}

export interface SomniaStore {
  getProfile(): Promise<Profile | null>;
  saveProfile(profile: Profile): Promise<void>;

  listSleepLogs(): Promise<SleepLog[]>;
  getSleepLog(id: string): Promise<SleepLog | null>;
  upsertSleepLog(log: SleepLog): Promise<void>;

  listDayEvents(): Promise<DayEvent[]>;
  upsertDayEvent(event: DayEvent): Promise<void>;

  listExperiments(): Promise<Experiment[]>;
  upsertExperiment(experiment: Experiment): Promise<void>;

  listCheckins(): Promise<ExperimentCheckin[]>;
  upsertCheckin(checkin: ExperimentCheckin): Promise<void>;

  listPatternFeedback(): Promise<PatternFeedback[]>;
  upsertPatternFeedback(feedback: PatternFeedback): Promise<void>;

  listReports(): Promise<WeeklyReportRow[]>;
  getReport(weekStart: string): Promise<WeeklyReportRow | null>;
  saveReport(report: WeeklyReportRow): Promise<void>;

  getMeta<K extends keyof MetaState>(key: K): Promise<MetaState[K]>;
  setMeta<K extends keyof MetaState>(key: K, value: MetaState[K]): Promise<void>;

  /** Wipe every record (tables stay). */
  clearAll(): Promise<void>;
  /** Replace everything with backup contents inside one transaction. */
  replaceAll(data: BackupData): Promise<ImportCounts>;
  /** Merge backup contents: newer updatedAt wins per record id; never hard-deletes. */
  mergeAll(data: BackupData): Promise<ImportCounts>;
}

/** Pure merge helper shared by both adapters. */
export function mergeRecords<T extends { id: string; updatedAt: string }>(
  existing: T[],
  incoming: T[],
): { toPut: T[]; counts: ImportCounts } {
  const byId = new Map(existing.map((r) => [r.id, r]));
  const toPut: T[] = [];
  let added = 0;
  let updated = 0;
  let skipped = 0;
  for (const row of incoming) {
    const prev = byId.get(row.id);
    if (!prev) {
      toPut.push(row);
      added++;
    } else if (row.updatedAt > prev.updatedAt) {
      toPut.push(row);
      updated++;
    } else {
      skipped++;
    }
  }
  return { toPut, counts: { added, updated, skipped } };
}

export function addCounts(a: ImportCounts, b: ImportCounts): ImportCounts {
  return { added: a.added + b.added, updated: a.updated + b.updated, skipped: a.skipped + b.skipped };
}

export function countBackupRecords(data: BackupData): number {
  return (
    1 +
    data.sleepLogs.length +
    data.dayEvents.length +
    data.experiments.length +
    data.checkins.length +
    data.patternFeedback.length +
    data.reports.length
  );
}
