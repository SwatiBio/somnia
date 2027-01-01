import { describe, expect, it } from 'vitest';
import {
  bandForScore,
  computeSriFromArrays,
  summarizeRegularity,
} from '../../../src/domain/regularity';
import { mkLog, makeProfile, NOW } from '../../helpers';
import type { ISODate } from '../../../src/domain/types';

const DATES: ISODate[] = [
  '2026-06-09',
  '2026-06-10',
  '2026-06-11',
  '2026-06-12',
  '2026-06-13',
  '2026-06-14',
  '2026-06-15',
];

function arr(ranges: Array<[number, number]>): Uint8Array {
  const a = new Uint8Array(1440);
  for (const [s, e] of ranges) a.fill(1, s, e);
  return a;
}

describe('SRI math', () => {
  it('identical days score 100.00', () => {
    const days = DATES.map(() => arr([[0, 420], [1380, 1440]]));
    expect(computeSriFromArrays(days)).toBe(100);
  });

  it('alternating day types A,B,A,B,A,B,A score 61.90', () => {
    const A = arr([[0, 420], [1380, 1440]]); // sleep 23:00-07:00
    const B = arr([[180, 660]]); // sleep 03:00-11:00
    const days = [A, B, A, B, A, B, A];
    expect(computeSriFromArrays(days)).toBe(61.9);
  });
});

describe('summarizeRegularity', () => {
  it('scores seven identical logged nights with all metrics', () => {
    const logs = DATES.map((d) => mkLog(d, '00:00', '07:00'));
    const profile = makeProfile();
    const summary = summarizeRegularity({ logs, profile, now: NOW });
    expect(summary.windowStart).toBe('2026-06-09');
    expect(summary.windowEnd).toBe('2026-06-15');
    expect(summary.nightsLogged).toBe(7);
    expect(summary.napsLogged).toBe(0);
    expect(summary.sri).toBe(100);
    expect(summary.regularityScore).toBe(100);
    expect(summary.band).toBe('strong');
    expect(summary.wakeSdMin).toBe(0);
    expect(summary.durationMeanMin).toBe(405); // 7h in bed - 15m latency
    // Midpoint is 03:30, target bedtime window midpoint differs, but wake anchor is met.
    expect(summary.midpointMeanMin).toBe(210);
    // Midnight start is 45 minutes after the 11:15 pm target bedtime, so it is off-window.
    expect(summary.adherencePct).toBe(0);
    expect(summary.onWindowNights).toBe(0);
    expect(summary.streak.logging).toBeGreaterThanOrEqual(7);
    expect(summary.streak.anchor).toBeGreaterThanOrEqual(7);
    expect(summary.habitual).not.toBeNull();
    expect(summary.habitual!.sleepStartMedianMin).toBe(0);
    expect(summary.habitual!.wakeMedianMin).toBe(420);
    expect(summary.sufficient).toBe(true);
  });

  it('returns a null score when fewer than four dates are covered', () => {
    const logs = [
      mkLog('2026-06-13', '00:00', '07:00'),
      mkLog('2026-06-14', '00:00', '07:00'),
      mkLog('2026-06-15', '00:00', '07:00'),
    ];
    const summary = summarizeRegularity({ logs, profile: makeProfile(), now: NOW });
    expect(summary.sri).toBeNull();
    expect(summary.regularityScore).toBeNull();
    expect(summary.band).toBe('baseline');
    expect(summary.sufficient).toBe(false);
    expect(summary.candidateDates).toBe(3);
  });

  it('scores the alternating realistic pattern lower than identical days', () => {
    const logs = DATES.map((d, i) =>
      i % 2 === 0 ? mkLog(d, '00:00', '07:00') : mkLog(d, '03:00', '10:00'),
    );
    const summary = summarizeRegularity({ logs, profile: makeProfile(), now: NOW });
    expect(summary.sri).not.toBeNull();
    expect(summary.sri!).toBeLessThan(100);
    expect(summary.regularityScore).toBe(Math.round(Math.min(100, Math.max(0, summary.sri!))));
  });

  it('computes wake SD, midpoint and social jetlag around the clock', () => {
    // Weekday nights 23:00 -> 07:00 (wake 420, midpoint 180)
    const logs = [
      mkLog('2026-06-09', '23:00', '07:00'),
      mkLog('2026-06-10', '23:00', '07:00'),
      mkLog('2026-06-11', '23:00', '07:00'),
      mkLog('2026-06-12', '23:00', '07:00'),
      // Weekend nights 01:00 -> 09:00 (wake 540, midpoint 300)
      mkLog('2026-06-13', '01:00', '09:00'),
      mkLog('2026-06-14', '01:00', '09:00'),
      mkLog('2026-06-15', '23:00', '07:00'),
    ];
    const summary = summarizeRegularity({ logs, profile: makeProfile(), now: NOW });
    expect(summary.wakeSdMin).toBeGreaterThan(20);
    expect(summary.midpointMeanMin).not.toBeNull();
    expect(summary.socialJetlagMin).toBe(120);
    expect(summary.durationMeanMin).toBe(465); // 8h in bed - 15m latency
  });

  it('applies adherence boundaries inclusively', () => {
    // start at targetBedtime - 15 (23:00) and wake at anchor + 30 (07:30) counts.
    const onBoundary = mkLog('2026-06-15', '23:00', '07:30');
    const s1 = summarizeRegularity({ logs: [onBoundary], profile: makeProfile(), now: NOW });
    expect(s1.onWindowNights).toBe(1);
    // start 16 min early (22:59) does not count.
    const tooEarly = mkLog('2026-06-15', '22:59', '07:00');
    const s2 = summarizeRegularity({ logs: [tooEarly], profile: makeProfile(), now: NOW });
    expect(s2.onWindowNights).toBe(0);
    // start 30 min late (23:45) counts, 31 min late (23:46) does not.
    expect(
      summarizeRegularity({ logs: [mkLog('2026-06-15', '23:45', '07:00')], profile: makeProfile(), now: NOW })
        .onWindowNights,
    ).toBe(1);
    expect(
      summarizeRegularity({ logs: [mkLog('2026-06-15', '23:46', '07:00')], profile: makeProfile(), now: NOW })
        .onWindowNights,
    ).toBe(0);
  });

  it('excludes deleted logs and counts naps', () => {
    const logs = [
      mkLog('2026-06-15', '00:00', '07:00'),
      mkLog('2026-06-14', '00:00', '07:00', { deletedAt: '2026-06-14T08:00:00.000Z' }),
      mkLog('2026-06-15', '14:00', '14:20', { kind: 'nap' }),
    ];
    const summary = summarizeRegularity({ logs, profile: makeProfile(), now: NOW });
    expect(summary.nightsLogged).toBe(1);
    expect(summary.napsLogged).toBe(1);
  });

  it('computes duration delta against a previous 7-day window with at least 4 nights', () => {
    const prevLogs = ['2026-06-05', '2026-06-06', '2026-06-07', '2026-06-08'].map((d) =>
      mkLog(d, '23:00', '07:00'), // asleep 465
    );
    const curLogs = DATES.map((d) => mkLog(d, '00:00', '06:00')); // 345 asleep
    const summary = summarizeRegularity({ logs: [...prevLogs, ...curLogs], profile: makeProfile(), now: NOW });
    expect(summary.durationMeanMin).toBe(345);
    expect(summary.durationMeanDeltaMin).toBe(345 - 465);
  });

  it('computes logging and anchor streaks ending today or yesterday', () => {
    const logs = [
      mkLog('2026-06-13', '23:00', '07:00'),
      mkLog('2026-06-14', '23:00', '07:00'),
      mkLog('2026-06-15', '23:00', '09:00'), // wake off anchor
    ];
    const summary = summarizeRegularity({ logs, profile: makeProfile(), now: NOW });
    expect(summary.streak.logging).toBe(3);
    expect(summary.streak.anchor).toBe(2);
    // No log today (now is next day): streak still counts through yesterday.
    const later = new Date('2026-06-16T12:00:00.000Z');
    const s2 = summarizeRegularity({ logs, profile: makeProfile(), now: later });
    expect(s2.streak.logging).toBe(3);
    // Yesterday's wake was off anchor, so the anchor streak is broken.
    expect(s2.streak.anchor).toBe(0);
  });

  it('habitual timing needs at least 3 nights', () => {
    const two = [mkLog('2026-06-14', '23:00', '07:00'), mkLog('2026-06-15', '23:00', '07:00')];
    expect(summarizeRegularity({ logs: two, profile: makeProfile(), now: NOW }).habitual).toBeNull();
  });

  it('maps bands', () => {
    expect(bandForScore(null)).toBe('baseline');
    expect(bandForScore(39)).toBe('irregular');
    expect(bandForScore(40)).toBe('building');
    expect(bandForScore(69)).toBe('building');
    expect(bandForScore(70)).toBe('steady');
    expect(bandForScore(84)).toBe('steady');
    expect(bandForScore(85)).toBe('strong');
  });
});
