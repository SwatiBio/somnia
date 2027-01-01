import { describe, expect, it } from 'vitest';
import { ensureLatestReport } from '../../../src/data/reportJob';
import { MemoryStore } from '../../../src/data/memoryStore';
import { makeProfile, mkLog, NOW } from '../../helpers';

const DATES = ['2026-06-08', '2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14'];

async function seeded(profileOverrides = {}) {
  const store = new MemoryStore();
  await store.saveProfile(
    makeProfile({ onboardingCompletedAt: '2026-06-01T00:00:00.000Z', ...profileOverrides }),
  );
  for (const d of DATES) await store.upsertSleepLog(mkLog(d, '23:10', '07:00'));
  return store;
}

describe('ensureLatestReport', () => {
  it('creates the latest complete week once and is idempotent', async () => {
    const store = await seeded();
    const first = await ensureLatestReport(store, NOW);
    expect(first).toEqual({ created: true, weekStart: '2026-06-08' });
    const rows = await store.listReports();
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('report_2026-06-08');
    expect(rows[0].payload.nightsLogged).toBe(7);

    const second = await ensureLatestReport(store, NOW);
    expect(second).toEqual({ created: false, weekStart: '2026-06-08' });
    expect(await store.listReports()).toHaveLength(1);
  });

  it('does nothing when onboarding is incomplete', async () => {
    const store = new MemoryStore();
    await store.saveProfile(makeProfile({ onboardingCompletedAt: null }));
    const result = await ensureLatestReport(store, NOW);
    expect(result).toEqual({ created: false, weekStart: null });
    expect(await store.listReports()).toHaveLength(0);
  });

  it('never creates a report for an in-progress week', async () => {
    const store = await seeded();
    // Sunday Jun 14: the week Jun 8-14 is not complete yet.
    const sunday = new Date('2026-06-14T12:00:00.000Z');
    const result = await ensureLatestReport(store, sunday);
    expect(result.weekStart).toBe('2026-06-01');
    expect(result.created).toBe(true);
    const rows = await store.listReports();
    expect(rows.some((r) => r.weekStart === '2026-06-08')).toBe(false);
  });

  it('stores a baseline payload under four nights', async () => {
    const store = new MemoryStore();
    await store.saveProfile(makeProfile({ onboardingCompletedAt: '2026-06-01T00:00:00.000Z' }));
    for (const d of ['2026-06-12', '2026-06-13', '2026-06-14']) {
      await store.upsertSleepLog(mkLog(d, '23:10', '07:00'));
    }
    const result = await ensureLatestReport(store, NOW);
    expect(result.created).toBe(true);
    const row = await store.getReport('2026-06-08');
    expect(row?.payload.dataQuality).toBe('baseline');
    expect(row?.payload.remSupport.score).toBeNull();
  });

  it('deduplicates concurrent calls through the in-flight guard', async () => {
    const store = await seeded();
    const [a, b] = await Promise.all([ensureLatestReport(store, NOW), ensureLatestReport(store, NOW)]);
    expect(a.created).toBe(true);
    expect(b.created).toBe(true);
    expect(await store.listReports()).toHaveLength(1);
  });

  it('builds deltas using the stored previous report', async () => {
    const store = new MemoryStore();
    await store.saveProfile(makeProfile({ onboardingCompletedAt: '2026-06-01T00:00:00.000Z' }));
    for (const d of ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05', '2026-06-06', '2026-06-07']) {
      await store.upsertSleepLog(mkLog(d, '23:00', '07:00'));
    }
    const prev = await ensureLatestReport(store, new Date('2026-06-08T12:00:00.000Z'));
    expect(prev).toEqual({ created: true, weekStart: '2026-06-01' });
    const prevRow = await store.getReport('2026-06-01');
    expect(prevRow?.payload.duration.meanMin).toBe(465);

    for (const d of DATES) await store.upsertSleepLog(mkLog(d, '23:10', '07:00'));
    const result = await ensureLatestReport(store, NOW);
    expect(result).toEqual({ created: true, weekStart: '2026-06-08' });
    const row = await store.getReport('2026-06-08');
    expect(row?.payload.duration.meanMin).toBe(455);
    expect(row?.payload.duration.deltaMin).toBe(455 - 465);
  });
});
