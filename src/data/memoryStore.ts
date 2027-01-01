// In-memory adapter for the SomniaStore seam. Used by tests and domain-level fakes.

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
import {
  DEFAULT_META,
  addCounts,
  mergeRecords,
  type BackupData,
  type ImportCounts,
  type SomniaStore,
} from './store';

export class MemoryStore implements SomniaStore {
  private profile: Profile | null = null;
  private sleepLogs = new Map<string, SleepLog>();
  private dayEvents = new Map<string, DayEvent>();
  private experiments = new Map<string, Experiment>();
  private checkins = new Map<string, ExperimentCheckin>();
  private patternFeedback = new Map<string, PatternFeedback>();
  private reports = new Map<string, WeeklyReportRow>();
  private meta: Partial<MetaState> = {};

  constructor(seed?: Partial<BackupData>) {
    if (seed?.profile) this.profile = { ...seed.profile };
    for (const row of seed?.sleepLogs ?? []) this.sleepLogs.set(row.id, { ...row });
    for (const row of seed?.dayEvents ?? []) this.dayEvents.set(row.id, { ...row });
    for (const row of seed?.experiments ?? []) this.experiments.set(row.id, { ...row });
    for (const row of seed?.checkins ?? []) this.checkins.set(row.id, { ...row });
    for (const row of seed?.patternFeedback ?? []) this.patternFeedback.set(row.id, { ...row });
    for (const row of seed?.reports ?? []) this.reports.set(row.id, { ...row });
    if (seed?.meta) this.meta = { ...seed.meta };
  }

  async getProfile(): Promise<Profile | null> {
    return this.profile ? { ...this.profile } : null;
  }
  async saveProfile(profile: Profile): Promise<void> {
    this.profile = { ...profile, id: 'local' };
  }

  async listSleepLogs(): Promise<SleepLog[]> {
    return [...this.sleepLogs.values()];
  }
  async getSleepLog(id: string): Promise<SleepLog | null> {
    return this.sleepLogs.get(id) ?? null;
  }
  async upsertSleepLog(log: SleepLog): Promise<void> {
    this.sleepLogs.set(log.id, log);
  }

  async listDayEvents(): Promise<DayEvent[]> {
    return [...this.dayEvents.values()];
  }
  async upsertDayEvent(event: DayEvent): Promise<void> {
    this.dayEvents.set(event.id, event);
  }

  async listExperiments(): Promise<Experiment[]> {
    return [...this.experiments.values()];
  }
  async upsertExperiment(experiment: Experiment): Promise<void> {
    this.experiments.set(experiment.id, experiment);
  }

  async listCheckins(): Promise<ExperimentCheckin[]> {
    return [...this.checkins.values()];
  }
  async upsertCheckin(checkin: ExperimentCheckin): Promise<void> {
    this.checkins.set(checkin.id, checkin);
  }

  async listPatternFeedback(): Promise<PatternFeedback[]> {
    return [...this.patternFeedback.values()];
  }
  async upsertPatternFeedback(feedback: PatternFeedback): Promise<void> {
    this.patternFeedback.set(feedback.id, feedback);
  }

  async listReports(): Promise<WeeklyReportRow[]> {
    return [...this.reports.values()];
  }
  async getReport(weekStart: string): Promise<WeeklyReportRow | null> {
    return [...this.reports.values()].find((r) => r.weekStart === weekStart) ?? null;
  }
  async saveReport(report: WeeklyReportRow): Promise<void> {
    this.reports.set(report.id, report);
  }

  async getMeta<K extends keyof MetaState>(key: K): Promise<MetaState[K]> {
    return (key in this.meta ? this.meta[key] : DEFAULT_META[key]) as MetaState[K];
  }
  async setMeta<K extends keyof MetaState>(key: K, value: MetaState[K]): Promise<void> {
    this.meta[key] = value;
  }

  async clearAll(): Promise<void> {
    this.profile = null;
    this.sleepLogs.clear();
    this.dayEvents.clear();
    this.experiments.clear();
    this.checkins.clear();
    this.patternFeedback.clear();
    this.reports.clear();
    this.meta = {};
  }

  async replaceAll(data: BackupData): Promise<ImportCounts> {
    await this.clearAll();
    this.profile = { ...data.profile, id: 'local' };
    for (const row of data.sleepLogs) this.sleepLogs.set(row.id, { ...row });
    for (const row of data.dayEvents) this.dayEvents.set(row.id, { ...row });
    for (const row of data.experiments) this.experiments.set(row.id, { ...row });
    for (const row of data.checkins) this.checkins.set(row.id, { ...row });
    for (const row of data.patternFeedback) this.patternFeedback.set(row.id, { ...row });
    for (const row of data.reports) this.reports.set(row.id, { ...row });
    this.meta = {
      lastBackupAt: data.meta.lastBackupAt,
      lastReadReportWeek: data.meta.lastReadReportWeek,
      installCardDismissed: data.meta.installCardDismissed,
      openSession: null,
      backupReminderSnoozedUntil: null,
      schemaVersion: 1,
    };
    const total =
      1 +
      data.sleepLogs.length +
      data.dayEvents.length +
      data.experiments.length +
      data.checkins.length +
      data.patternFeedback.length +
      data.reports.length;
    return { added: total, updated: 0, skipped: 0 };
  }

  async mergeAll(data: BackupData): Promise<ImportCounts> {
    let counts: ImportCounts = { added: 0, updated: 0, skipped: 0 };
    const mergeMap = <T extends { id: string; updatedAt: string }>(map: Map<string, T>, incoming: T[]) => {
      const { toPut, counts: c } = mergeRecords([...map.values()], incoming);
      for (const row of toPut) map.set(row.id, { ...row });
      counts = addCounts(counts, c);
    };

    if (!this.profile) {
      this.profile = { ...data.profile, id: 'local' };
      counts = addCounts(counts, { added: 1, updated: 0, skipped: 0 });
    } else if (data.profile.updatedAt > this.profile.updatedAt && data.profile.onboardingCompletedAt) {
      this.profile = { ...data.profile, id: 'local' };
      counts = addCounts(counts, { added: 0, updated: 1, skipped: 0 });
    } else {
      counts = addCounts(counts, { added: 0, updated: 0, skipped: 1 });
    }

    mergeMap(this.sleepLogs, data.sleepLogs);
    mergeMap(this.dayEvents, data.dayEvents);
    mergeMap(this.experiments, data.experiments);
    mergeMap(this.checkins, data.checkins);
    mergeMap(this.patternFeedback, data.patternFeedback);
    mergeMap(this.reports, data.reports);

    if (data.meta.lastBackupAt && (!this.meta.lastBackupAt || data.meta.lastBackupAt > this.meta.lastBackupAt)) {
      this.meta.lastBackupAt = data.meta.lastBackupAt;
    }
    if (data.meta.lastReadReportWeek) this.meta.lastReadReportWeek = data.meta.lastReadReportWeek;
    if (typeof this.meta.schemaVersion !== 'number') this.meta.schemaVersion = 1;
    return counts;
  }
}
