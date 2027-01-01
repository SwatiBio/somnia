import { describe, expect, it } from 'vitest';
import {
  BACKUP_ERROR_MESSAGE,
  applyBackup,
  createBackupFile,
  parseBackup,
  serializeBackup,
  type BackupFile,
} from '../../../src/data/backup';
import { MemoryStore } from '../../../src/data/memoryStore';
import { DexieStore, SomniaDb } from '../../../src/data/db';
import { StorageError, type BackupData, type SomniaStore } from '../../../src/data/store';
import { buildWeeklyReport } from '../../../src/domain/weeklyReport';
import type { ReportPayload, WeeklyReportRow } from '../../../src/domain/types';
import {
  makeProfile,
  mkCheckin,
  mkEvent,
  mkExperiment,
  mkLog,
  NOW,
} from '../../helpers';

const DATES = ['2026-06-08', '2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14'];

function fixture(): BackupData {
  const profile = makeProfile({ onboardingCompletedAt: '2026-06-01T00:00:00.000Z', companionName: 'Nimbus' });
  const logs = DATES.map((d) => mkLog(d, '23:10', '07:00'));
  const events = [mkEvent('2026-06-13', '20:00', 'caffeine')];
  const exp = mkExperiment({
    id: 'exp-1',
    key: 'morning_light',
    status: 'active',
    startDate: '2026-06-08',
    endDate: '2026-06-14',
  });
  const checkins = [mkCheckin('exp-1', '2026-06-08', true), mkCheckin('exp-1', '2026-06-09', true)];
  const feedback = [
    {
      id: 'fb-1',
      kind: 'short_night' as const,
      localDate: '2026-06-10',
      status: 'confirmed' as const,
      createdAt: '2026-06-10T12:00:00.000Z',
      updatedAt: '2026-06-10T12:00:00.000Z',
    },
  ];
  const payload: ReportPayload = buildWeeklyReport({
    weekStart: '2026-06-08',
    profile,
    logs,
    events,
    experiments: [exp],
    checkins,
    feedback,
    now: NOW,
  });
  const reports: WeeklyReportRow[] = [
    {
      id: 'report_2026-06-08',
      weekStart: '2026-06-08',
      payload,
      generatedAt: payload.generatedAt,
      updatedAt: payload.generatedAt,
    },
  ];
  return {
    profile,
    sleepLogs: logs,
    dayEvents: events,
    experiments: [exp],
    checkins,
    patternFeedback: feedback,
    reports,
    meta: { lastBackupAt: '2026-06-15T12:00:00.000Z', lastReadReportWeek: null, installCardDismissed: false },
  };
}

async function seededStore(store: SomniaStore): Promise<void> {
  const data = fixture();
  await store.saveProfile(data.profile);
  for (const l of data.sleepLogs) await store.upsertSleepLog(l);
  for (const e of data.dayEvents) await store.upsertDayEvent(e);
  for (const e of data.experiments) await store.upsertExperiment(e);
  for (const c of data.checkins) await store.upsertCheckin(c);
  for (const f of data.patternFeedback) await store.upsertPatternFeedback(f);
  for (const r of data.reports) await store.saveReport(r);
}

async function snapshot(store: SomniaStore) {
  const [profile, sleepLogs, dayEvents, experiments, checkins, patternFeedback, reports] = await Promise.all([
    store.getProfile(),
    store.listSleepLogs(),
    store.listDayEvents(),
    store.listExperiments(),
    store.listCheckins(),
    store.listPatternFeedback(),
    store.listReports(),
  ]);
  const sortById = <T extends { id: string }>(rows: T[]) => rows.slice().sort((a, b) => a.id.localeCompare(b.id));
  return {
    profile,
    sleepLogs: sortById(sleepLogs),
    dayEvents: sortById(dayEvents),
    experiments: sortById(experiments),
    checkins: sortById(checkins),
    patternFeedback: sortById(patternFeedback),
    reports: sortById(reports),
  };
}

describe('backup round trip', () => {
  it('exports, parses, and replaces on a fresh store with identical data', async () => {
    const source = new MemoryStore();
    await seededStore(source);
    const before = await snapshot(source);

    const file = await createBackupFile(source, NOW);
    expect(file.app).toBe('somnia');
    expect(file.schemaVersion).toBe(1);
    expect(await source.getMeta('lastBackupAt')).toBe(NOW.toISOString());

    const parsed = parseBackup(serializeBackup(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.summary.sleepLogs).toBe(7);
    expect(parsed.summary.total).toBe(1 + 7 + 1 + 1 + 2 + 1 + 1);

    const target = new MemoryStore();
    const result = await applyBackup(target, parsed.file, 'replace');
    expect(result.mode).toBe('replace');
    expect(result.added).toBe(parsed.summary.total);
    expect(result.updated).toBe(0);
    expect(await snapshot(target)).toEqual(before);
    expect(await target.getMeta('lastBackupAt')).toBe(NOW.toISOString());
  });

  it('works the same through the Dexie adapter', async () => {
    const dbName = `somnia-test-${Math.random().toString(36).slice(2)}`;
    const db = new SomniaDb(dbName);
    const source = new DexieStore(db);
    await seededStore(source);
    const before = await snapshot(source);

    const file = await createBackupFile(source, NOW);
    const parsed = parseBackup(serializeBackup(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const db2 = new SomniaDb(`${dbName}-2`);
    const target = new DexieStore(db2);
    const result = await applyBackup(target, parsed.file, 'replace');
    expect(result.added).toBeGreaterThan(0);
    expect(await snapshot(target)).toEqual(before);

    await db.delete();
    await db2.delete();
  });

  it('excludes openSession from the backup', async () => {
    const store = new MemoryStore();
    await seededStore(store);
    await store.setMeta('openSession', { startedAt: NOW.toISOString(), timezone: 'UTC' });
    const file = await createBackupFile(store, NOW);
    expect(JSON.stringify(file)).not.toContain('openSession');
  });
});

describe('parseBackup validation', () => {
  const valid = (): BackupFile => {
    const data = fixture();
    return { app: 'somnia', schemaVersion: 1, exportedAt: NOW.toISOString(), data };
  };

  it('rejects malformed JSON and wrong app', () => {
    expect(parseBackup('{not json')).toMatchObject({ ok: false, code: 'invalid', message: BACKUP_ERROR_MESSAGE });
    const wrong = { ...valid(), app: 'other' };
    expect(parseBackup(JSON.stringify(wrong))).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('rejects a newer schema version with the newer-version code', () => {
    const newer = { ...valid(), schemaVersion: 2 };
    expect(parseBackup(JSON.stringify(newer))).toMatchObject({
      ok: false,
      code: 'newer-version',
      message: BACKUP_ERROR_MESSAGE,
    });
  });

  it('rejects duplicate ids in a table', () => {
    const file = valid();
    file.data.sleepLogs.push({ ...file.data.sleepLogs[0] });
    expect(parseBackup(JSON.stringify(file))).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('rejects an invalid log where wake is not after start', () => {
    const file = valid();
    file.data.sleepLogs[0] = { ...file.data.sleepLogs[0], wakeTime: file.data.sleepLogs[0].sleepStart };
    expect(parseBackup(JSON.stringify(file))).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('rejects over-length notes and companion names', () => {
    const noteFile = valid();
    noteFile.data.sleepLogs[0].note = 'x'.repeat(141);
    expect(parseBackup(JSON.stringify(noteFile))).toMatchObject({ ok: false });
    const nameFile = valid();
    nameFile.data.profile.companionName = 'x'.repeat(25);
    expect(parseBackup(JSON.stringify(nameFile))).toMatchObject({ ok: false });
  });

  it('rejects files over 20 MB', () => {
    expect(parseBackup('x'.repeat(20 * 1024 * 1024 + 1))).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('rejects missing tables', () => {
    const file = valid() as unknown as { data: Record<string, unknown> };
    delete file.data.sleepLogs;
    expect(parseBackup(JSON.stringify(file))).toMatchObject({ ok: false, code: 'invalid' });
  });
});

describe('merge semantics', () => {
  it('adds missing, updates newer, keeps newer local, and reports exact counts', async () => {
    const local = new MemoryStore();
    const base = fixture();
    await local.saveProfile(base.profile);
    // Local log A is newer; local log B is older than incoming; incoming log C is new.
    const logA = { ...base.sleepLogs[0], id: 'log-a', updatedAt: '2026-06-15T10:00:00.000Z', note: 'local newer' };
    const logB = { ...base.sleepLogs[1], id: 'log-b', updatedAt: '2026-06-15T08:00:00.000Z', note: 'local older' };
    await local.upsertSleepLog(logA);
    await local.upsertSleepLog(logB);

    const incoming = fixture();
    incoming.sleepLogs = [
      { ...logA, updatedAt: '2026-06-15T09:00:00.000Z', note: 'incoming older' },
      { ...logB, updatedAt: '2026-06-15T11:00:00.000Z', note: 'incoming newer' },
      { ...base.sleepLogs[2], id: 'log-c', updatedAt: '2026-06-15T07:00:00.000Z' },
    ];
    incoming.dayEvents = [];
    incoming.experiments = [];
    incoming.checkins = [];
    incoming.patternFeedback = [];
    incoming.reports = [];
    incoming.profile = { ...base.profile, updatedAt: '2026-06-01T00:00:00.000Z' }; // older than local

    const beforeIds = (await local.listSleepLogs()).map((l) => l.id).sort();
    const result = await local.mergeAll(incoming);
    // sleepLogs: A skipped, B updated, C added = 1/1/1; profile skipped = +1 skipped
    expect(result).toEqual({ added: 1, updated: 1, skipped: 2 });

    const logs = await local.listSleepLogs();
    expect(logs.find((l) => l.id === 'log-a')!.note).toBe('local newer');
    expect(logs.find((l) => l.id === 'log-b')!.note).toBe('incoming newer');
    expect(logs.find((l) => l.id === 'log-c')).toBeTruthy();
    // Existing ids are never removed by merge.
    for (const id of beforeIds) expect(logs.some((l) => l.id === id)).toBe(true);
  });

  it('a newer tombstone wins like any update', async () => {
    const local = new MemoryStore();
    const base = fixture();
    await local.saveProfile(base.profile);
    const live = { ...base.sleepLogs[0], id: 'log-x', deletedAt: null, updatedAt: '2026-06-15T08:00:00.000Z' };
    await local.upsertSleepLog(live);
    const incoming = fixture();
    incoming.sleepLogs = [{ ...live, deletedAt: '2026-06-15T09:00:00.000Z', updatedAt: '2026-06-15T09:00:00.000Z' }];
    incoming.dayEvents = [];
    incoming.experiments = [];
    incoming.checkins = [];
    incoming.patternFeedback = [];
    incoming.reports = [];
    await local.mergeAll(incoming);
    const rows = await local.listSleepLogs();
    expect(rows).toHaveLength(1);
    expect(rows[0].deletedAt).toBe('2026-06-15T09:00:00.000Z');
  });

  it('replaces the profile only when incoming is newer and onboarding is complete', async () => {
    const local = new MemoryStore();
    const base = fixture();
    await local.saveProfile(base.profile);
    const incoming = fixture();
    incoming.sleepLogs = [];
    incoming.dayEvents = [];
    incoming.experiments = [];
    incoming.checkins = [];
    incoming.patternFeedback = [];
    incoming.reports = [];
    incoming.profile = { ...incoming.profile, companionName: 'NewName', updatedAt: '2026-06-16T00:00:00.000Z' };
    await local.mergeAll(incoming);
    expect((await local.getProfile())?.companionName).toBe('NewName');

    incoming.profile = { ...incoming.profile, companionName: 'Offboarded', updatedAt: '2026-06-17T00:00:00.000Z', onboardingCompletedAt: null };
    await local.mergeAll(incoming);
    expect((await local.getProfile())?.companionName).toBe('NewName');
  });
});

describe('store seam contract', () => {
  async function contract(store: SomniaStore) {
    expect(await store.getProfile()).toBeNull();
    const profile = makeProfile();
    await store.saveProfile(profile);
    expect((await store.getProfile())?.wakeAnchorMin).toBe(420);
    const log = mkLog('2026-06-15', '23:00', '07:00');
    await store.upsertSleepLog(log);
    expect(await store.getSleepLog(log.id)).toEqual(log);
    expect(await store.listSleepLogs()).toHaveLength(1);
    await store.setMeta('lastReadReportWeek', '2026-06-08');
    expect(await store.getMeta('lastReadReportWeek')).toBe('2026-06-08');
    await store.clearAll();
    expect(await store.getProfile()).toBeNull();
    expect(await store.listSleepLogs()).toHaveLength(0);
    expect(await store.getMeta('lastReadReportWeek')).toBeNull();
  }

  it('passes against MemoryStore', async () => {
    await contract(new MemoryStore());
  });

  it('passes against DexieStore', async () => {
    const db = new SomniaDb(`contract-${Math.random().toString(36).slice(2)}`);
    const store = new DexieStore(db);
    await contract(store);
    await db.delete();
  });

  it('wraps adapter failures in StorageError', async () => {
    const broken = {
      profile: { put: async () => { throw new Error('QuotaExceededError'); } },
    } as unknown as SomniaDb;
    const store = new DexieStore(broken);
    await expect(store.saveProfile(makeProfile())).rejects.toBeInstanceOf(StorageError);
  });
});
