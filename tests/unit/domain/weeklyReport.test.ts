import { describe, expect, it } from 'vitest';
import {
  buildWeeklyReport,
  latestCompleteWeek,
  reportIdFor,
} from '../../../src/domain/weeklyReport';
import type { Experiment, ReportPayload } from '../../../src/domain/types';
import { mkCheckin, mkExperiment, mkLog, makeProfile, NOW } from '../../helpers';

const WEEK_START = '2026-06-08';
const WEEK_END = '2026-06-14';
const WEEK_DATES = [
  '2026-06-08',
  '2026-06-09',
  '2026-06-10',
  '2026-06-11',
  '2026-06-12',
  '2026-06-13',
  '2026-06-14',
];

function weekNights() {
  return WEEK_DATES.map((d) => mkLog(d, '23:10', '07:00'));
}

function baseInput(overrides: Partial<Parameters<typeof buildWeeklyReport>[0]> = {}) {
  return {
    weekStart: WEEK_START,
    profile: makeProfile(),
    logs: weekNights(),
    events: [],
    experiments: [],
    checkins: [],
    feedback: [],
    previousReport: null,
    now: NOW,
    ...overrides,
  };
}

describe('latestCompleteWeek', () => {
  it('returns the week that just ended on Monday', () => {
    expect(latestCompleteWeek(new Date('2026-06-15T01:00:00.000Z'), 'UTC')).toEqual({
      weekStart: '2026-06-08',
      weekEnd: '2026-06-14',
    });
  });

  it('returns the previous full week on a Sunday', () => {
    expect(latestCompleteWeek(new Date('2026-06-14T12:00:00.000Z'), 'UTC')).toEqual({
      weekStart: '2026-06-01',
      weekEnd: '2026-06-07',
    });
  });

  it('returns the current in-progress week only after it ends', () => {
    expect(latestCompleteWeek(new Date('2026-06-17T12:00:00.000Z'), 'UTC')).toEqual({
      weekStart: '2026-06-08',
      weekEnd: '2026-06-14',
    });
  });

  it('uses the local date in the given timezone', () => {
    // Sunday 12:30 UTC is already Monday 00:30 in Auckland.
    expect(latestCompleteWeek(new Date('2026-06-14T12:30:00.000Z'), 'UTC')).toEqual({
      weekStart: '2026-06-01',
      weekEnd: '2026-06-07',
    });
    expect(latestCompleteWeek(new Date('2026-06-14T12:30:00.000Z'), 'Pacific/Auckland')).toEqual({
      weekStart: '2026-06-08',
      weekEnd: '2026-06-14',
    });
  });
});

describe('buildWeeklyReport', () => {
  it('builds a full report for seven logged nights', () => {
    const report = buildWeeklyReport(baseInput());
    expect(report.weekStart).toBe(WEEK_START);
    expect(report.weekEnd).toBe(WEEK_END);
    expect(report.dataQuality).toBe('good');
    expect(report.nightsLogged).toBe(7);
    expect(report.napsLogged).toBe(0);
    expect(report.duration.meanMin).toBe(455); // 8h10 in bed - 15m latency
    expect(report.duration.nights7hPlus).toBe(7);
    expect(report.nightly).toHaveLength(7);
    expect(report.nightly.every((n) => n.asleepMin === 455)).toBe(true);
    expect(report.regularity.score).not.toBeNull();
    expect(report.regularity.midpointMeanMin).toBe(185); // 3:05 am
    expect(report.regularity.band).not.toBe('baseline');
    expect(report.remSupport.score).not.toBeNull();
    expect(report.remSupport.parts).not.toBeNull();
    expect(report.remSupport.parts!.duration).toBe(100);
    expect(report.patterns).toEqual([]);
    expect(report.companion.headline).toBe('Your week held fairly steady.');
    expect(report.companion.state).toBe('calm');
    expect(report.companion.body).toBe('You logged 7 of 7 nights. Your sleep midpoint was 3:05 am.');
    expect(report.nextFocus).toBe('morning_light');
  });

  it('marks a 4-5 night week as partial', () => {
    const logs = WEEK_DATES.slice(0, 5).map((d) => mkLog(d, '23:10', '07:00'));
    const report = buildWeeklyReport(baseInput({ logs }));
    expect(report.dataQuality).toBe('partial');
    expect(report.companion.body).toBe('5 of 7 nights logged. Treat this report as a sketch.');
  });

  it('builds a baseline payload under four nights', () => {
    const logs = ['2026-06-12', '2026-06-13', '2026-06-14'].map((d) => mkLog(d, '23:10', '07:00'));
    const report = buildWeeklyReport(baseInput({ logs }));
    expect(report.dataQuality).toBe('baseline');
    expect(report.nightsLogged).toBe(3);
    expect(report.regularity.score).toBeNull();
    expect(report.regularity.sri).toBeNull();
    expect(report.regularity.band).toBe('baseline');
    expect(report.remSupport.score).toBeNull();
    expect(report.remSupport.parts).toBeNull();
    expect(report.patterns).toEqual([]);
    expect(report.experiments).toEqual([]);
    expect(report.nextFocus).toBe('anchor_wake');
    expect(report.companion.headline).toBe('Building your baseline.');
    expect(report.companion.state).toBe('calm');
    expect(report.companion.body).toBe('Log 1 more night to unlock your full report.');
    expect(report.duration.meanMin).toBe(455);
  });

  it('says "4 more nights" when nothing is logged', () => {
    const report = buildWeeklyReport(baseInput({ logs: [] }));
    expect(report.dataQuality).toBe('baseline');
    expect(report.companion.body).toBe('Log 4 more nights to unlock your full report.');
  });

  it('handles healthy missing nights inside nightly data', () => {
    const logs = WEEK_DATES.filter((d) => d !== '2026-06-10').map((d) => mkLog(d, '23:10', '07:00'));
    const report = buildWeeklyReport(baseInput({ logs }));
    expect(report.nightly).toHaveLength(7);
    const missing = report.nightly.find((n) => n.localDate === '2026-06-10');
    expect(missing).toEqual({ localDate: '2026-06-10', asleepMin: null, onWindow: null });
  });
});

describe('experiment outcomes', () => {
  const manual = (startDate: string, endDate: string): Experiment =>
    mkExperiment({ id: 'exp-manual', key: 'morning_light', status: 'active', startDate, endDate });

  it('marks 3 eligible days (start Jun 12) as not enough data', () => {
    const exp = manual('2026-06-12', '2026-06-18');
    const checkins = ['2026-06-12', '2026-06-13', '2026-06-14'].map((d) => mkCheckin(exp.id, d, true));
    const report = buildWeeklyReport(baseInput({ experiments: [exp], checkins }));
    expect(report.experiments).toHaveLength(1);
    expect(report.experiments[0].adherencePct).toBe(100);
    expect(report.experiments[0].verdict).toBe('not-enough-data');
    expect(report.experiments[0].note).toBe('Not enough logged days this week to tell.');
  });

  it('marks 4 eligible days at 75% as stuck-with-it', () => {
    const exp = manual('2026-06-11', '2026-06-17');
    const checkins = [
      mkCheckin(exp.id, '2026-06-11', true),
      mkCheckin(exp.id, '2026-06-12', true),
      mkCheckin(exp.id, '2026-06-13', true),
      mkCheckin(exp.id, '2026-06-14', false),
    ];
    const report = buildWeeklyReport(baseInput({ experiments: [exp], checkins }));
    expect(report.experiments[0].adherencePct).toBe(75);
    expect(report.experiments[0].verdict).toBe('stuck-with-it');
    expect(report.experiments[0].title).toBe('Get light within an hour of waking');
  });

  it('marks 4 eligible days at 50% as partly', () => {
    const exp = manual('2026-06-11', '2026-06-17');
    const checkins = [
      mkCheckin(exp.id, '2026-06-11', true),
      mkCheckin(exp.id, '2026-06-12', true),
    ];
    const report = buildWeeklyReport(baseInput({ experiments: [exp], checkins }));
    expect(report.experiments[0].adherencePct).toBe(50);
    expect(report.experiments[0].verdict).toBe('partly');
  });

  it('evaluates auto-measured experiments only on logged nights', () => {
    const exp = mkExperiment({
      id: 'exp-anchor',
      key: 'anchor_wake',
      status: 'active',
      startDate: '2026-06-09',
      endDate: '2026-06-15',
    });
    // Logs are 23:10 -> 07:00 = on anchor every day (6 logged nights in range).
    const report = buildWeeklyReport(baseInput({ experiments: [exp] }));
    expect(report.experiments[0].adherencePct).toBe(100);
    expect(report.experiments[0].verdict).toBe('stuck-with-it');
  });

  it('ignores experiments outside the week', () => {
    const old = mkExperiment({
      id: 'old',
      key: 'anchor_wake',
      status: 'done',
      startDate: '2026-05-01',
      endDate: '2026-05-07',
    });
    const report = buildWeeklyReport(baseInput({ experiments: [old] }));
    expect(report.experiments).toEqual([]);
  });
});

describe('deltas and snapshots', () => {
  it('computes deltas against a stored previous report', () => {
    const current = buildWeeklyReport(baseInput());
    const previous: ReportPayload = {
      ...current,
      generatedAt: '2026-06-08T06:00:00.000Z',
      duration: { ...current.duration, meanMin: 430 },
      regularity: { ...current.regularity, score: 60 },
      remSupport: { ...current.remSupport, score: 70 },
    };
    const next = buildWeeklyReport(baseInput({ previousReport: previous }));
    expect(next.duration.deltaMin).toBe(455 - 430);
    expect(next.regularity.deltaDurationMin).toBe(455 - 430);
    expect(next.regularity.deltaScore).toBe(current.regularity.score! - 60);
    expect(next.remSupport.delta).toBe(current.remSupport.score! - 70);
  });

  it('recomputes deltas from logs when no previous report is stored', () => {
    const prevLogs = ['2026-06-05', '2026-06-06', '2026-06-07'].map((d) => mkLog(d, '23:00', '07:00')); // 465 asleep
    // Previous week Jun 1-7 needs >= 4 nights for a recomputed delta; add Jun 4.
    prevLogs.push(mkLog('2026-06-04', '23:00', '07:00'));
    const report = buildWeeklyReport(baseInput({ logs: [...prevLogs, ...weekNights()] }));
    expect(report.duration.deltaMin).toBe(455 - 465);
    expect(report.regularity.deltaScore).not.toBeNull();
  });

  it('is deterministic for identical inputs', () => {
    const a = buildWeeklyReport(baseInput());
    const b = buildWeeklyReport(baseInput());
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(reportIdFor(WEEK_START)).toBe('report_2026-06-08');
  });
});
