// Dexie schema and the IndexedDB adapter for SomniaStore.

import Dexie, { type Table } from 'dexie';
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
  StorageError,
  addCounts,
  mergeRecords,
  type BackupData,
  type ImportCounts,
  type SomniaStore,
} from './store';

interface MetaRow {
  key: string;
  value: unknown;
}

export class SomniaDb extends Dexie {
  profile!: Table<Profile, string>;
  sleepLogs!: Table<SleepLog, string>;
  dayEvents!: Table<DayEvent, string>;
  experiments!: Table<Experiment, string>;
  checkins!: Table<ExperimentCheckin, string>;
  patternFeedback!: Table<PatternFeedback, string>;
  reports!: Table<WeeklyReportRow, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'somnia') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      sleepLogs: 'id, localDate, updatedAt',
      dayEvents: 'id, localDate, updatedAt',
      experiments: 'id, key, status, updatedAt',
      checkins: 'id, experimentId, localDate, updatedAt',
      patternFeedback: 'id, kind, localDate, updatedAt',
      reports: 'id, weekStart, updatedAt',
      meta: 'key',
    });
  }
}

export const db = new SomniaDb();

async function guard<T>(label: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof StorageError) throw err;
    throw new StorageError(`Couldn't save to this device (${label}).`, err);
  }
}

export class DexieStore implements SomniaStore {
  private database: SomniaDb;

  constructor(database: SomniaDb = db) {
    this.database = database;
  }

  async getProfile(): Promise<Profile | null> {
    return guard('profile', async () => (await this.database.profile.get('local')) ?? null);
  }

  async saveProfile(profile: Profile): Promise<void> {
    return guard('profile', async () => { await this.database.profile.put({ ...profile, id: 'local' }); });
  }

  async listSleepLogs(): Promise<SleepLog[]> {
    return guard('sleepLogs', () => this.database.sleepLogs.toArray());
  }

  async getSleepLog(id: string): Promise<SleepLog | null> {
    return guard('sleepLogs', async () => (await this.database.sleepLogs.get(id)) ?? null);
  }

  async upsertSleepLog(log: SleepLog): Promise<void> {
    return guard('sleepLogs', async () => { await this.database.sleepLogs.put(log); });
  }

  async listDayEvents(): Promise<DayEvent[]> {
    return guard('dayEvents', () => this.database.dayEvents.toArray());
  }

  async upsertDayEvent(event: DayEvent): Promise<void> {
    return guard('dayEvents', async () => { await this.database.dayEvents.put(event); });
  }

  async listExperiments(): Promise<Experiment[]> {
    return guard('experiments', () => this.database.experiments.toArray());
  }

  async upsertExperiment(experiment: Experiment): Promise<void> {
    return guard('experiments', async () => { await this.database.experiments.put(experiment); });
  }

  async listCheckins(): Promise<ExperimentCheckin[]> {
    return guard('checkins', () => this.database.checkins.toArray());
  }

  async upsertCheckin(checkin: ExperimentCheckin): Promise<void> {
    return guard('checkins', async () => { await this.database.checkins.put(checkin); });
  }

  async listPatternFeedback(): Promise<PatternFeedback[]> {
    return guard('patternFeedback', () => this.database.patternFeedback.toArray());
  }

  async upsertPatternFeedback(feedback: PatternFeedback): Promise<void> {
    return guard('patternFeedback', async () => { await this.database.patternFeedback.put(feedback); });
  }

  async listReports(): Promise<WeeklyReportRow[]> {
    return guard('reports', () => this.database.reports.toArray());
  }

  async getReport(weekStart: string): Promise<WeeklyReportRow | null> {
    return guard('reports', async () => {
      const rows = await this.database.reports.toArray();
      return rows.find((r) => r.weekStart === weekStart) ?? null;
    });
  }

  async saveReport(report: WeeklyReportRow): Promise<void> {
    return guard('reports', async () => { await this.database.reports.put(report); });
  }

  async getMeta<K extends keyof MetaState>(key: K): Promise<MetaState[K]> {
    return guard('meta', async () => {
      const row = await this.database.meta.get(key);
      return (row ? row.value : DEFAULT_META[key]) as MetaState[K];
    });
  }

  async setMeta<K extends keyof MetaState>(key: K, value: MetaState[K]): Promise<void> {
    return guard('meta', async () => { await this.database.meta.put({ key, value }); });
  }

  async clearAll(): Promise<void> {
    return guard('clear', async () => {
      await this.database.transaction('rw', this.database.tables, async () => {
        for (const table of this.database.tables) {
          await table.clear();
        }
      });
    });
  }

  async replaceAll(data: BackupData): Promise<ImportCounts> {
    return guard('replace', async () => {
      let total = 0;
      await this.database.transaction('rw', this.database.tables, async () => {
        for (const table of this.database.tables) await table.clear();
        await this.database.profile.put({ ...data.profile, id: 'local' });
        await this.database.sleepLogs.bulkPut(data.sleepLogs);
        await this.database.dayEvents.bulkPut(data.dayEvents);
        await this.database.experiments.bulkPut(data.experiments);
        await this.database.checkins.bulkPut(data.checkins);
        await this.database.patternFeedback.bulkPut(data.patternFeedback);
        await this.database.reports.bulkPut(data.reports);
        await this.database.meta.bulkPut([
          { key: 'lastBackupAt', value: data.meta.lastBackupAt },
          { key: 'lastReadReportWeek', value: data.meta.lastReadReportWeek },
          { key: 'installCardDismissed', value: data.meta.installCardDismissed },
          { key: 'openSession', value: null },
          { key: 'backupReminderSnoozedUntil', value: null },
          { key: 'schemaVersion', value: 1 },
        ]);
        total =
          1 +
          data.sleepLogs.length +
          data.dayEvents.length +
          data.experiments.length +
          data.checkins.length +
          data.patternFeedback.length +
          data.reports.length;
      });
      return { added: total, updated: 0, skipped: 0 };
    });
  }

  async mergeAll(data: BackupData): Promise<ImportCounts> {
    return guard('merge', async () => {
      let counts: ImportCounts = { added: 0, updated: 0, skipped: 0 };
      await this.database.transaction('rw', this.database.tables, async () => {
        const mergeTable = async <T extends { id: string; updatedAt: string }>(
          table: Table<T, string>,
          incoming: T[],
        ) => {
          const existing = await table.toArray();
          const { toPut, counts: c } = mergeRecords(existing, incoming);
          if (toPut.length > 0) await table.bulkPut(toPut);
          counts = addCounts(counts, c);
        };

        const existingProfile = await this.database.profile.get('local');
        if (!existingProfile) {
          await this.database.profile.put({ ...data.profile, id: 'local' });
          counts = addCounts(counts, { added: 1, updated: 0, skipped: 0 });
        } else if (data.profile.updatedAt > existingProfile.updatedAt && data.profile.onboardingCompletedAt) {
          await this.database.profile.put({ ...data.profile, id: 'local' });
          counts = addCounts(counts, { added: 0, updated: 1, skipped: 0 });
        } else {
          counts = addCounts(counts, { added: 0, updated: 0, skipped: 1 });
        }

        await mergeTable(this.database.sleepLogs, data.sleepLogs);
        await mergeTable(this.database.dayEvents, data.dayEvents);
        await mergeTable(this.database.experiments, data.experiments);
        await mergeTable(this.database.checkins, data.checkins);
        await mergeTable(this.database.patternFeedback, data.patternFeedback);
        await mergeTable(this.database.reports, data.reports);

        const prevBackup = (await this.database.meta.get('lastBackupAt'))?.value as string | null | undefined;
        if (data.meta.lastBackupAt && (!prevBackup || data.meta.lastBackupAt > prevBackup)) {
          await this.database.meta.put({ key: 'lastBackupAt', value: data.meta.lastBackupAt });
        }
        if (data.meta.lastReadReportWeek) {
          await this.database.meta.put({ key: 'lastReadReportWeek', value: data.meta.lastReadReportWeek });
        }
        if (typeof (await this.database.meta.get('schemaVersion'))?.value !== 'number') {
          await this.database.meta.put({ key: 'schemaVersion', value: 1 });
        }
      });
      return counts;
    });
  }
}

export const appStore = new DexieStore(db);
