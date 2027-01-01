import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  circularDiffMin,
  circularMean,
  circularMedian,
  circularSd,
  formatClock,
  formatDuration,
  localClockMin,
  localDateOf,
  resolveNextLocal,
  startOfLocalDay,
  weekdayOf,
} from '../../../src/domain/time';

describe('time foundations', () => {
  it('formats clocks in 12h and 24h', () => {
    expect(formatClock(0, '12h')).toBe('12:00 am');
    expect(formatClock(1395, '12h')).toBe('11:15 pm');
    expect(formatClock(870, '12h')).toBe('2:30 pm');
    expect(formatClock(420, '12h')).toBe('7:00 am');
    expect(formatClock(1395, '24h')).toBe('23:15');
  });

  it('formats durations', () => {
    expect(formatDuration(450)).toBe('7 h 30 m');
    expect(formatDuration(465)).toBe('7 h 45 m');
    expect(formatDuration(45)).toBe('45 m');
    expect(formatDuration(420)).toBe('7 h');
    expect(formatDuration(null)).toBe('--');
  });

  it('computes circular differences', () => {
    expect(circularDiffMin(10, 1430)).toBe(20);
    expect(circularDiffMin(1430, 10)).toBe(-20);
    expect(circularDiffMin(900, 1395)).toBe(-495);
    expect(circularDiffMin(0, 0)).toBe(0);
  });

  it('computes circular medians and means across midnight', () => {
    expect(circularMedian([1430, 10])).toBe(0);
    expect(circularMedian([1440 - 10, 0, 10])).toBe(0);
    // 23:15, 23:00, 23:40, 00:30 -> median 23:27:30 (1407.5)
    expect(circularMedian([1395, 1380, 1420, 30])).toBe(1407.5);
    const mean = circularMean([1400, 20]); // 23:20 and 00:20 -> 23:50
    expect(Math.round(mean)).toBe(1430);
    expect(circularMean([180, 190, 200])).toBeCloseTo(190, 5);
  });

  it('computes sample SD around the circular median', () => {
    const sd = circularSd([420, 430, 410, 425]);
    // offsets around median 425: -5, 5, -15, 0 -> sample SD
    const values = [-5, 5, -15, 0];
    const mean = values.reduce((a, b) => a + b, 0) / 4;
    const expected = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / 3);
    expect(sd!).toBeCloseTo(expected, 5);
    expect(circularSd([420])).toBeNull();
  });

  it('resolves next local times including tomorrow shift', () => {
    const now = new Date('2026-06-10T10:00:00.000Z');
    const today = resolveNextLocal(900, 'UTC', now);
    expect(today.iso).toBe('2026-06-10T15:00:00.000Z');
    expect(today.shiftedDays).toBe(0);
    expect(today.localDate).toBe('2026-06-10');
    expect(today.dstNote).toBeNull();

    const tomorrow = resolveNextLocal(540, 'UTC', now);
    expect(tomorrow.iso).toBe('2026-06-11T09:00:00.000Z');
    expect(tomorrow.shiftedDays).toBe(1);

    const equal = resolveNextLocal(600, 'UTC', now); // 10:00 equals now -> tomorrow
    expect(equal.iso).toBe('2026-06-11T10:00:00.000Z');
    expect(equal.shiftedDays).toBe(1);
  });

  it('handles DST gaps and overlaps in Europe/Berlin', () => {
    // 2026-03-29 02:30 does not exist in Berlin.
    const nowGap = new Date('2026-03-28T22:00:00.000Z'); // 23:00 CET
    const gap = resolveNextLocal(150, 'Europe/Berlin', nowGap);
    expect(gap.iso).toBe('2026-03-29T01:30:00.000Z'); // 03:30 CEST
    expect(gap.dstNote).toContain("doesn't exist");
    expect(gap.dstNote).toContain('3:30 am');

    // 2026-10-25 02:30 happens twice; first occurrence is CEST.
    const nowOverlap = new Date('2026-10-24T20:00:00.000Z'); // 22:00 CEST
    const overlap = resolveNextLocal(150, 'Europe/Berlin', nowOverlap);
    expect(overlap.iso).toBe('2026-10-25T00:30:00.000Z');
    expect(overlap.dstNote).toContain('happens twice');
    expect(localClockMin(new Date(overlap.iso), 'Europe/Berlin')).toBe(150);
    expect(localClockMin(new Date(new Date(overlap.iso).getTime() + 3_600_000), 'Europe/Berlin')).toBe(150);
  });

  it('handles DST gaps and overlaps in America/New_York', () => {
    const gap = resolveNextLocal(150, 'America/New_York', new Date('2026-03-08T05:00:00.000Z'));
    expect(gap.iso).toBe('2026-03-08T07:30:00.000Z'); // 03:30 EDT
    expect(gap.dstNote).toContain("doesn't exist");
    const overlap = resolveNextLocal(90, 'America/New_York', new Date('2026-11-01T04:00:00.000Z'));
    expect(overlap.iso).toBe('2026-11-01T05:30:00.000Z'); // 01:30 EDT
    expect(overlap.dstNote).toContain('happens twice');
  });

  it('works with local dates and weekdays', () => {
    expect(localDateOf(new Date('2026-06-15T23:30:00.000Z'), 'Pacific/Auckland')).toBe('2026-06-16');
    expect(addLocalDays('2026-06-30', 1)).toBe('2026-07-01');
    expect(addLocalDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(weekdayOf('2026-06-15')).toBe(1); // Monday
    expect(weekdayOf('2026-06-14')).toBe(0); // Sunday
    expect(startOfLocalDay('2026-06-10', 'UTC').toISOString()).toBe('2026-06-10T00:00:00.000Z');
  });
});
