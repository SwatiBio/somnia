import { describe, expect, it } from 'vitest';
import {
  autoExperimentHeld,
  buildRemPlan,
  composeRemScore,
  progressForExperiment,
  rankedExperimentKeys,
  scoreRemSupport,
} from '../../../src/domain/remPlan';
import type { Experiment, ExperimentCheckin, SleepLog } from '../../../src/domain/types';
import {
  mkCheckin,
  mkEvent,
  mkExperiment,
  mkLog,
  makeProfile,
  NOW,
} from '../../helpers';

const DATES = ['2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14', '2026-06-15'];

function weekLogs(start = '00:00', wake = '07:00'): SleepLog[] {
  return DATES.map((d) => mkLog(d, start, wake));
}

function baseInput(overrides: Partial<Parameters<typeof buildRemPlan>[0]> = {}) {
  return {
    profile: makeProfile(),
    logs: weekLogs(),
    events: [],
    experiments: [],
    checkins: [],
    feedback: [],
    now: NOW,
    ...overrides,
  };
}

describe('REM-support score', () => {
  it('composes the documented test vector to 83', () => {
    const parts = { duration: 100, regularity: 74, timing: 88.57142857142857, substances: 75, windDown: 60 };
    expect(composeRemScore(parts)).toBe(83);
    expect(composeRemScore({ duration: 100, regularity: 74, timing: 88.57, substances: 75, windDown: 60 })).toBe(83);
  });

  it('returns null score with fewer than 3 nights', () => {
    const logs = [mkLog('2026-06-15', '00:00', '07:00'), mkLog('2026-06-14', '00:00', '07:00')];
    const result = scoreRemSupport({ profile: makeProfile(), logs, events: [], now: NOW });
    expect(result.score).toBeNull();
    expect(result.parts).toBeNull();
    expect(result.confidence).toBe('provisional');
  });

  it('scores seven on-window nights with neutral wind-down and no substances', () => {
    const profile = makeProfile(); // anchor 7:00, target 23:15
    const logs = DATES.map((d) => mkLog(d, '23:10', '07:00'));
    const result = scoreRemSupport({ profile, logs, events: [], now: NOW });
    expect(result.score).not.toBeNull();
    expect(result.parts).not.toBeNull();
    const parts = result.parts!;
    // 7 h 35 m asleep -> inside 7-9 h
    expect(parts.duration).toBe(100);
    // 7 nights logged in the last 14 days -> personalized
    expect(result.confidence).toBe('personalized');
    expect(parts.substances).toBe(100);
    expect(parts.windDown).toBe(60);
    expect(parts.timing).toBeGreaterThan(90);
    expect(result.score).toBe(
      composeRemScore({
        duration: parts.duration,
        regularity: parts.regularity,
        timing: parts.timing,
        substances: parts.substances,
        windDown: parts.windDown,
      }),
    );
  });

  it('penalizes duration outside 7-9 hours by 10 points per 30 minutes', () => {
    const logs = DATES.map((d) => mkLog(d, '00:00', '06:00')); // asleep 345 = 5h45 -> 75 min deficit -> 25 pts
    const result = scoreRemSupport({ profile: makeProfile(), logs, events: [], now: NOW });
    expect(result.parts!.duration).toBe(75);
  });

  it('penalizes late caffeine and evening alcohol 25 points per qualifying night', () => {
    const logs = DATES.map((d) => mkLog(d, '23:10', '07:00'));
    const events = [
      mkEvent('2026-06-14', '20:00', 'caffeine'), // night of Jun 14 sleepStart 23:10 -> within 9h
      mkEvent('2026-06-13', '21:30', 'alcohol'), // within 3h of Jun 13 23:10
    ];
    const result = scoreRemSupport({ profile: makeProfile(), logs, events, now: NOW });
    expect(result.parts!.substances).toBe(50);
    expect(result.parts!.windDown).toBe(60);
  });

  it('counts wind-down check-ins when a wind-down experiment is active', () => {
    const exp = mkExperiment({
      key: 'wind_down_30',
      status: 'active',
      startDate: '2026-06-09',
      endDate: '2026-06-15',
    });
    const checkins = ['2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12'].map((d) => mkCheckin(exp.id, d, true));
    checkins.push(mkCheckin(exp.id, '2026-06-13', false));
    const result = scoreRemSupport({
      profile: makeProfile(),
      logs: weekLogs(),
      events: [],
      experiments: [exp],
      checkins,
      now: NOW,
    });
    expect(result.parts!.windDown).toBeCloseTo((4 / 7) * 100, 1);
  });

  it('is personalized with 7 nights logged in the last 14 days', () => {
    const result = scoreRemSupport({ profile: makeProfile(), logs: weekLogs(), events: [], now: NOW });
    expect(result.confidence).toBe('personalized');
  });
});

describe('experiment selection', () => {
  it('suggests anchor_wake first for a brand-new user', () => {
    const keys = rankedExperimentKeys(baseInput({ logs: [] }));
    expect(keys[0]).toBe('anchor_wake');
    expect(keys).toContain('cool_dark_quiet');
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('applies onboarding priorities', () => {
    const profile = makeProfile({
      onboardingAnswers: {
        usualBedtimeMin: 1380,
        usualWakeMin: 600, // late wake
        freeDayWakeMin: null,
        latencyChoice: '10-20',
        sleepNeedMin: 480,
        caffeineCups: 3,
        lastCaffeineMin: 900, // 3 pm, within 9h of 11:15 pm
        alcoholNightsPerWeek: 3,
        habits: ['screens_in_bed', 'late_meals'],
        sleepiness: 'sometimes',
        fellAsleepDrivingOrWorking: false,
        snoringOrGasping: 'no',
        noticedBreathingPauses: 'no',
        goals: [],
        ageBand: '25-44',
      },
    });
    const keys = rankedExperimentKeys(baseInput({ profile, logs: [] }));
    expect(keys).toContain('morning_light');
    expect(keys).toContain('caffeine_cutoff');
    expect(keys).toContain('alcohol_free');
    expect(keys).toContain('wind_down_30');
    expect(keys).toContain('earlier_meal');
    // export priority: anchor_wake (new) before consistent_bed_window etc.
    expect(keys.indexOf('anchor_wake')).toBeLessThan(keys.indexOf('morning_light'));
  });

  it('excludes active, recently done (21 days) and recently dismissed (60 days) experiments', () => {
    const active = mkExperiment({ key: 'anchor_wake', status: 'active', startDate: '2026-06-15', endDate: '2026-06-21' });
    const doneRecent = mkExperiment({
      key: 'morning_light',
      status: 'done',
      startDate: '2026-06-01',
      endDate: '2026-06-07',
      updatedAt: '2026-06-08T00:00:00.000Z',
    });
    const doneOld = mkExperiment({
      key: 'alcohol_free',
      status: 'done',
      startDate: '2026-05-01',
      endDate: '2026-05-07',
      updatedAt: '2026-05-08T00:00:00.000Z',
    });
    const dismissedRecent = mkExperiment({
      key: 'cool_dark_quiet',
      status: 'dismissed',
      updatedAt: '2026-06-05T00:00:00.000Z',
    });
    const profile = makeProfile({
      onboardingAnswers: {
        usualBedtimeMin: 1380,
        usualWakeMin: 420,
        freeDayWakeMin: null,
        latencyChoice: '10-20',
        sleepNeedMin: 480,
        caffeineCups: 0,
        lastCaffeineMin: null,
        alcoholNightsPerWeek: 3,
        habits: [],
        sleepiness: 'rarely',
        fellAsleepDrivingOrWorking: false,
        snoringOrGasping: 'no',
        noticedBreathingPauses: 'no',
        goals: [],
        ageBand: '25-44',
      },
    });
    const keys = rankedExperimentKeys(
      baseInput({ profile, logs: [], experiments: [active, doneRecent, doneOld, dismissedRecent] }),
    );
    expect(keys).not.toContain('anchor_wake');
    expect(keys).not.toContain('morning_light');
    expect(keys).not.toContain('cool_dark_quiet');
    expect(keys).toContain('alcohol_free');
  });
});

describe('auto-measured experiments and progress', () => {
  const profile = makeProfile();

  it('anchor_wake holds when wake is within 30 minutes of the anchor', () => {
    expect(autoExperimentHeld('anchor_wake', profile, [mkLog('2026-06-15', '23:00', '07:30')], '2026-06-15')).toBe(true);
    expect(autoExperimentHeld('anchor_wake', profile, [mkLog('2026-06-15', '23:00', '08:00')], '2026-06-15')).toBe(false);
    expect(autoExperimentHeld('anchor_wake', profile, [], '2026-06-15')).toBeNull();
  });

  it('consistent_bed_window holds inside targetBedtime -15..+30', () => {
    expect(autoExperimentHeld('consistent_bed_window', profile, [mkLog('2026-06-15', '23:00', '07:00')], '2026-06-15')).toBe(true);
    expect(autoExperimentHeld('consistent_bed_window', profile, [mkLog('2026-06-15', '23:45', '07:00')], '2026-06-15')).toBe(true);
    expect(autoExperimentHeld('consistent_bed_window', profile, [mkLog('2026-06-15', '22:50', '07:00')], '2026-06-15')).toBe(false);
    expect(autoExperimentHeld('consistent_bed_window', profile, [], '2026-06-15')).toBeNull();
  });

  it('nap_guardrail holds for short naps or naps ending 4+ hours before bedtime', () => {
    expect(autoExperimentHeld('nap_guardrail', profile, [mkLog('2026-06-15', '20:00', '20:20', { kind: 'nap' })], '2026-06-15')).toBe(true);
    expect(autoExperimentHeld('nap_guardrail', profile, [mkLog('2026-06-15', '14:00', '15:45', { kind: 'nap' })], '2026-06-15')).toBe(true);
    expect(autoExperimentHeld('nap_guardrail', profile, [mkLog('2026-06-15', '20:00', '21:00', { kind: 'nap' })], '2026-06-15')).toBe(false);
    expect(autoExperimentHeld('nap_guardrail', profile, [], '2026-06-15')).toBeNull();
  });

  it('progress counts auto days and manual check-ins', () => {
    const logs = [
      mkLog('2026-06-13', '23:00', '07:00'),
      mkLog('2026-06-14', '23:00', '07:00'),
      mkLog('2026-06-15', '23:00', '08:00'), // off anchor
    ];
    const autoExp = mkExperiment({ key: 'anchor_wake', status: 'active', startDate: '2026-06-13', endDate: '2026-06-19' });
    const autoProgress = progressForExperiment(autoExp, profile, logs, [], '2026-06-15');
    expect(autoProgress.completedDays).toBe(2);
    expect(autoProgress.todayDone).toBe(false);
    expect(autoProgress.todayAuto).toBe(true);
    expect(autoProgress.targetDays).toBe(7);

    const manual = mkExperiment({ key: 'morning_light', status: 'active', startDate: '2026-06-13', endDate: '2026-06-19' });
    const checkins: ExperimentCheckin[] = [
      mkCheckin(manual.id, '2026-06-13', true),
      mkCheckin(manual.id, '2026-06-14', true),
      mkCheckin(manual.id, '2026-06-15', true),
    ];
    const manualProgress = progressForExperiment(manual, profile, logs, checkins, '2026-06-15');
    expect(manualProgress.completedDays).toBe(3);
    expect(manualProgress.todayDone).toBe(true);
    expect(manualProgress.todayAuto).toBeNull();
  });
});

describe('buildRemPlan', () => {
  it('caps active experiments at 2 and returns a library and next focus', () => {
    const exps: Experiment[] = [
      mkExperiment({ id: 'e1', key: 'anchor_wake', status: 'active', startDate: '2026-06-14', endDate: '2026-06-20' }),
      mkExperiment({ id: 'e2', key: 'morning_light', status: 'active', startDate: '2026-06-15', endDate: '2026-06-21' }),
      mkExperiment({ id: 'e3', key: 'wind_down_30', status: 'active', startDate: '2026-06-15', endDate: '2026-06-21' }),
    ];
    const plan = buildRemPlan(baseInput({ experiments: exps }));
    expect(plan.active).toHaveLength(2);
    expect(plan.active[0].key).toBe('anchor_wake');
    expect(plan.library).toHaveLength(9);
    expect(plan.nextFocus).not.toBeNull();
    expect(plan.active[0].definition.title).toBe('Anchor your wake time');
    expect(plan.score.score).not.toBeNull();
  });
});
