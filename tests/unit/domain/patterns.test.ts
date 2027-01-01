import { describe, expect, it } from 'vitest';
import { detectPatterns } from '../../../src/domain/patterns';
import type { PatternFeedback, PatternKind, SleepLog } from '../../../src/domain/types';
import { mkEvent, mkLog, makeProfile, NOW } from '../../helpers';

function kinds(logs: SleepLog[], events: Parameters<typeof detectPatterns>[0]['events'] = [], overrides = {}) {
  return detectPatterns({ logs, events, profile: makeProfile(overrides), now: NOW }).map((p) => p.kind);
}

function patternOf(kind: PatternKind, logs: SleepLog[], events: Parameters<typeof detectPatterns>[0]['events'] = [], overrides = {}) {
  return detectPatterns({ logs, events, profile: makeProfile(overrides), now: NOW }).find((p) => p.kind === kind);
}

describe('pattern rules', () => {
  it('short_night triggers under 6 hours asleep', () => {
    const p = patternOf('short_night', [mkLog('2026-06-15', '00:00', '05:45')]);
    expect(p?.severity).toBe('notice');
    expect(p?.evidence).toContain('Last night you slept about 5 h 30 m');
    expect(p?.experimentKey).toBe('consistent_bed_window');
    expect(kinds([mkLog('2026-06-15', '00:00', '06:30')])).not.toContain('short_night');
  });

  it('short_sleep_streak triggers on two consecutive nights under 6.5 hours', () => {
    const logs = [mkLog('2026-06-14', '00:00', '06:00'), mkLog('2026-06-15', '00:00', '06:00')];
    const p = patternOf('short_sleep_streak', logs);
    expect(p?.severity).toBe('flag');
    expect(p?.count).toBe(2);
    expect(kinds([mkLog('2026-06-14', '00:00', '06:00')])).not.toContain('short_sleep_streak');
  });

  it('long_night triggers over 10 hours asleep', () => {
    const p = patternOf('long_night', [mkLog('2026-06-15', '21:00', '09:00')]);
    expect(p?.severity).toBe('info');
    expect(p?.experimentKey).toBeNull();
  });

  it('late_onset escalates from info to notice and reflects direction', () => {
    const normal = ['2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14'].map((d) => mkLog(d, '23:20', '07:00'));
    const one = patternOf('late_onset', [...normal, mkLog('2026-06-15', '02:00', '10:00')]);
    expect(one?.severity).toBe('info');
    expect(one?.title).toBe('Bedtime drifted later');
    const two = patternOf('late_onset', [...normal.slice(1), mkLog('2026-06-14', '02:00', '10:00'), mkLog('2026-06-15', '02:00', '10:00')]);
    expect(two?.severity).toBe('notice');
    expect(two?.count).toBe(2);
    // Exactly 120 minutes away does not trigger.
    expect(kinds([...normal.slice(1), mkLog('2026-06-14', '01:20', '08:00')])).not.toContain('late_onset');
    expect(kinds([...normal.slice(1), mkLog('2026-06-14', '01:21', '08:00')])).toContain('late_onset');
  });

  it('wake_drift triggers over 90 minutes from the anchor and escalates', () => {
    const one = patternOf('wake_drift', [mkLog('2026-06-15', '23:00', '09:00')]);
    expect(one?.severity).toBe('info');
    const two = patternOf('wake_drift', [mkLog('2026-06-14', '23:00', '09:00'), mkLog('2026-06-15', '23:00', '09:00')]);
    expect(two?.severity).toBe('notice');
    // 90 minutes exactly does not trigger; 91 does.
    expect(kinds([mkLog('2026-06-15', '23:00', '08:30')])).not.toContain('wake_drift');
    expect(kinds([mkLog('2026-06-15', '23:00', '08:31')])).toContain('wake_drift');
  });

  it('late_caffeine matches caffeine within 9 hours before sleep start', () => {
    const logs = [mkLog('2026-06-15', '23:00', '07:00')]; // sleeps Jun 14 23:00 UTC
    const inside = mkEvent('2026-06-14', '14:00', 'caffeine');
    const outside = mkEvent('2026-06-14', '13:00', 'caffeine');
    expect(kinds(logs, [inside])).toContain('late_caffeine');
    expect(kinds(logs, [outside])).not.toContain('late_caffeine');
    const two = [
      mkEvent('2026-06-14', '15:00', 'caffeine'),
      mkEvent('2026-06-14', '20:00', 'caffeine'),
    ];
    const p = patternOf('late_caffeine', logs, two);
    expect(p?.severity).toBe('notice');
    expect(p?.count).toBe(2);
    expect(p?.experimentKey).toBe('caffeine_cutoff');
  });

  it('evening_alcohol matches alcohol within 3 hours before sleep start', () => {
    const logs = [mkLog('2026-06-15', '23:00', '07:00')];
    expect(kinds(logs, [mkEvent('2026-06-14', '20:30', 'alcohol')])).toContain('evening_alcohol');
    expect(kinds(logs, [mkEvent('2026-06-14', '19:30', 'alcohol')])).not.toContain('evening_alcohol');
  });

  it('late_nap triggers when a nap ends within 4 hours of target bedtime', () => {
    const nap = mkLog('2026-06-15', '20:00', '21:00', { kind: 'nap' });
    const p = patternOf('late_nap', [nap]);
    expect(p?.severity).toBe('notice');
    expect(p?.experimentKey).toBe('nap_guardrail');
    // Ends exactly 4 hours before 11:15 pm (19:15) -> circular diff 240 -> still late (<= 240).
    const boundary = mkLog('2026-06-15', '18:00', '19:15', { kind: 'nap' });
    expect(kinds([boundary])).toContain('late_nap');
    // A short 20-minute nap ending 5 hours before bedtime is not late.
    const ok = mkLog('2026-06-15', '18:00', '18:20', { kind: 'nap' });
    expect(kinds([ok])).not.toContain('late_nap');
  });

  it('long_nap triggers for naps of 60+ minutes starting at 2 pm or later', () => {
    const p = patternOf('long_nap', [mkLog('2026-06-14', '15:00', '16:15', { kind: 'nap' })]);
    expect(p?.severity).toBe('info');
    expect(kinds([mkLog('2026-06-14', '12:00', '13:30', { kind: 'nap' })])).not.toContain('long_nap');
  });

  it('missing_logs requires onboarding at least 2 days ago and 2 of last 3 days empty', () => {
    const logs = [mkLog('2026-06-12', '00:00', '07:00')];
    const onboardingCompletedAt = '2026-06-01T00:00:00.000Z';
    expect(kinds(logs, [], { onboardingCompletedAt })).toContain('missing_logs');
    expect(kinds(logs, [], { onboardingCompletedAt: null })).not.toContain('missing_logs');
    // Newly onboarded yesterday -> no missing_logs.
    expect(kinds([], [], { onboardingCompletedAt: '2026-06-14T10:00:00.000Z' })).not.toContain('missing_logs');
  });

  it('weekend_shift compares weekend and weekday midpoints', () => {
    const logs = [
      mkLog('2026-06-09', '23:00', '07:00'),
      mkLog('2026-06-10', '23:00', '07:00'),
      mkLog('2026-06-11', '23:00', '07:00'),
      mkLog('2026-06-12', '23:00', '07:00'),
      mkLog('2026-06-13', '01:00', '09:00'),
      mkLog('2026-06-14', '01:00', '09:00'),
      mkLog('2026-06-15', '23:00', '07:00'),
    ];
    const p = patternOf('weekend_shift', logs);
    expect(p?.severity).toBe('notice');
    expect(p?.evidence).toContain('120 minutes later');
    // One weekend night is not enough.
    expect(kinds(logs.filter((l) => l.localDate !== '2026-06-14'))).not.toContain('weekend_shift');
  });

  it('shift_pattern triggers after three late-start nights', () => {
    const logs = [
      mkLog('2026-06-13', '01:00', '09:00'),
      mkLog('2026-06-14', '01:00', '09:00'),
      mkLog('2026-06-15', '01:00', '09:00'),
    ];
    const p = patternOf('shift_pattern', logs);
    expect(p?.severity).toBe('info');
    expect(p?.count).toBe(3);
    expect(kinds(logs.slice(1))).not.toContain('shift_pattern');
  });
});

describe('pattern feedback and ordering', () => {
  const shortNightLogs = [mkLog('2026-06-15', '00:00', '05:45')];

  it('dismissal hides a kind for 13 days and it returns on day 14', () => {
    const lateFb: PatternFeedback[] = [
      {
        id: 'fb1',
        kind: 'late_onset',
        localDate: '2026-06-15',
        status: 'dismissed',
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    ];
    const freshLate = (wakeDate: string, normalDates: string[]) => [
      ...normalDates.map((d) => mkLog(d, '23:20', '07:00')),
      mkLog(wakeDate, '02:00', '10:00'),
    ];
    const hasLate = (logs: SleepLog[], now: Date) =>
      detectPatterns({ logs, events: [], profile: makeProfile(), now, feedback: lateFb }).some(
        (p) => p.kind === 'late_onset',
      );

    // Feedback was dismissed on Jun 15. On Jun 28 (age 13) a fresh late night is hidden.
    const logs13 = freshLate('2026-06-28', ['2026-06-25', '2026-06-26', '2026-06-27']);
    expect(hasLate(logs13, new Date('2026-06-28T12:00:00.000Z'))).toBe(false);
    // On Jun 29 (age 14) an equivalent fresh late night shows again.
    const logs14 = freshLate('2026-06-29', ['2026-06-26', '2026-06-27', '2026-06-28']);
    expect(hasLate(logs14, new Date('2026-06-29T12:00:00.000Z'))).toBe(true);
  });

  it('confirmed feedback marks the card as confirmed', () => {
    const fb: PatternFeedback[] = [
      {
        id: 'fbc',
        kind: 'short_night',
        localDate: '2026-06-15',
        status: 'confirmed',
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    ];
    const p = detectPatterns({ logs: shortNightLogs, events: [], profile: makeProfile(), now: NOW, feedback: fb }).find(
      (x) => x.kind === 'short_night',
    );
    expect(p?.confirmed).toBe(true);
  });

  it('sorts flag > notice > info and ignores other-kind feedback', () => {
    const logs = [
      mkLog('2026-06-14', '00:00', '06:00'),
      mkLog('2026-06-15', '00:00', '05:45'),
    ];
    const list = detectPatterns({ logs, events: [], profile: makeProfile(), now: NOW });
    expect(list[0].severity).toBe('flag');
    const order = list.map((p) => p.severity);
    const ranks = order.map((s) => ({ flag: 3, notice: 2, info: 1 })[s]);
    expect([...ranks].sort((a, b) => b - a)).toEqual(ranks);
    const fb: PatternFeedback[] = [
      {
        id: 'fb2',
        kind: 'late_nap',
        localDate: '2026-06-15',
        status: 'dismissed',
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    ];
    const still = detectPatterns({ logs, events: [], profile: makeProfile(), now: NOW, feedback: fb });
    expect(still.some((p) => p.kind === 'short_sleep_streak')).toBe(true);
  });
});
