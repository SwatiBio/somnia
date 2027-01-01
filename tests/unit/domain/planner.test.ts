import { describe, expect, it } from 'vitest';
import { planSleep, scheduleFromWakeAnchor, preferredCyclesForNeed } from '../../../src/domain/planner';
import type { PlannerProfile } from '../../../src/domain/planner';
import { makeProfile } from '../../helpers';

const NOW = new Date('2026-06-10T10:00:00.000Z');

function plannerProfile(overrides: Partial<PlannerProfile> = {}): PlannerProfile {
  const p = makeProfile();
  return {
    timezone: p.timezone,
    wakeAnchorMin: p.wakeAnchorMin,
    targetBedtimeMin: p.targetBedtimeMin,
    sleepLatencyMin: p.sleepLatencyMin,
    preferredCycles: p.preferredCycles,
    timeFormat: p.timeFormat,
    ...overrides,
  };
}

describe('schedule derivation', () => {
  it('derives target bedtime from wake anchor, latency, and cycles', () => {
    expect(scheduleFromWakeAnchor(420, 15, 5).targetBedtimeMin).toBe(1395); // 11:15 pm
    expect(scheduleFromWakeAnchor(420, 15, 6).targetBedtimeMin).toBe(1305); // 9:45 pm
    expect(preferredCyclesForNeed(480)).toBe(5);
    expect(preferredCyclesForNeed(510)).toBe(6);
    expect(preferredCyclesForNeed(540)).toBe(6);
  });
});

describe('planner V1: the 3 pm case', () => {
  it('auto-resolves to a nap and recommends a full cycle', () => {
    const result = planSleep({ mode: 'sleepAt', clockMin: 900, intent: 'auto', profile: plannerProfile(), now: NOW });
    expect(result.intent).toBe('nap');
    expect(result.autoResolved).toBe(true);
    expect(result.options.map((o) => o.id)).toEqual(['full_cycle', 'power_nap']);

    const full = result.options[0];
    expect(full.lightsOut).toBe('2026-06-10T15:00:00.000Z');
    expect(full.wake).toBe('2026-06-10T16:45:00.000Z');
    expect(full.timeInBedMin).toBe(105);
    expect(full.asleepMin).toBe(90);
    expect(full.cycles).toBe(1);
    expect(full.remHint).toBe('possible');
    expect(full.recommended).toBe(true);

    const power = result.options[1];
    expect(power.wake).toBe('2026-06-10T15:20:00.000Z');
    expect(power.timeInBedMin).toBe(20);
    expect(power.asleepMin).toBe(12);
    expect(power.cycles).toBeNull();
    expect(power.remHint).toBe('unlikely');
    expect(power.recommended).toBe(false);

    expect(result.caveats).toEqual([]);
    expect(result.resolved.dateLabel).toBe('Today');
    expect(result.resolved.dstNote).toBeNull();

    expect(result.daytimeMain).not.toBeNull();
    const wakes = result.daytimeMain!.wakeOptions.map((o) => [o.id, o.wake]);
    expect(wakes).toEqual([
      ['main_5', '2026-06-10T22:45:00.000Z'],
      ['main_6', '2026-06-11T00:15:00.000Z'],
      ['main_4', '2026-06-10T21:15:00.000Z'],
    ]);
    expect(result.daytimeMain!.caveat).toContain('runs against your body clock');

    expect(result.notes[0]).toContain('Your wake anchor is 7:00 am');
    expect(result.notes[1]).toContain('15-minute fall-asleep estimate');
  });
});

describe('planner V2: wake at 7 am', () => {
  it('offers bedtimes protecting 4, 5, and 6 cycles with 5 recommended', () => {
    const result = planSleep({ mode: 'wakeAt', clockMin: 420, intent: 'auto', profile: plannerProfile(), now: NOW });
    expect(result.intent).toBe('main');
    expect(result.resolved.at).toBe('2026-06-11T07:00:00.000Z');
    expect(result.resolved.dateLabel).toBe('Tomorrow');
    expect(result.options.map((o) => o.id)).toEqual(['main_5', 'main_6', 'main_4']);
    expect(result.options.map((o) => o.lightsOut)).toEqual([
      '2026-06-10T23:15:00.000Z',
      '2026-06-10T21:45:00.000Z',
      '2026-06-11T00:45:00.000Z',
    ]);
    expect(result.options.map((o) => o.timeInBedMin)).toEqual([465, 555, 375]);
    expect(result.options.map((o) => o.asleepMin)).toEqual([450, 540, 360]);
    expect(result.options.map((o) => o.recommended)).toEqual([true, false, false]);
    expect(result.daytimeMain).toBeNull();
    expect(result.notes.some((n) => n.includes('protect at least 4 full cycles'))).toBe(true);
  });
});

describe('planner V3: late-day nap', () => {
  it('adds the late-nap caveat and recommends the quick reset', () => {
    const result = planSleep({ mode: 'sleepAt', clockMin: 1200, intent: 'auto', profile: plannerProfile(), now: NOW });
    expect(result.intent).toBe('nap');
    expect(result.options.map((o) => o.id)).toEqual(['power_nap', 'full_cycle']);
    expect(result.options[0].recommended).toBe(true);
    expect(result.options[0].wake).toBe('2026-06-10T20:20:00.000Z');
    expect(result.options[1].wake).toBe('2026-06-10T21:45:00.000Z');
    expect(result.caveats.map((c) => c.code)).toEqual(['late_full_cycle_nap']);
  });
});

describe('planner V4: night sleep at target bedtime', () => {
  it('auto-resolves to main sleep with 5 cycles recommended first', () => {
    const result = planSleep({ mode: 'sleepAt', clockMin: 1395, intent: 'auto', profile: plannerProfile(), now: NOW });
    expect(result.intent).toBe('main');
    expect(result.options.map((o) => o.id)).toEqual(['main_5', 'main_6', 'main_4']);
    expect(result.options.map((o) => o.wake)).toEqual([
      '2026-06-11T07:00:00.000Z',
      '2026-06-11T08:30:00.000Z',
      '2026-06-11T05:30:00.000Z',
    ]);
    expect(result.caveats).toEqual([]);
    expect(result.daytimeMain).toBeNull();
  });
});

describe('planner V5: past-the-bedtime wakeAt shift', () => {
  it('moves the wake to the next day when 4 cycles no longer fit', () => {
    const early = new Date('2026-06-10T06:00:00.000Z');
    const result = planSleep({ mode: 'wakeAt', clockMin: 420, intent: 'auto', profile: plannerProfile(), now: early });
    expect(result.resolved.at).toBe('2026-06-11T07:00:00.000Z');
    expect(result.resolved.shiftedDays).toBe(1);
    expect(result.resolved.dateLabel).toBe('Tomorrow');
    expect(result.caveats).toEqual([]);
    expect(result.options[0].lightsOut).toBe('2026-06-10T23:15:00.000Z');
  });
});

describe('planner V6: DST', () => {
  it('reports the DST gap note for a nonexistent wall time', () => {
    const berlin = plannerProfile({
      timezone: 'Europe/Berlin',
      wakeAnchorMin: 420,
      targetBedtimeMin: 1395,
    });
    const result = planSleep({
      mode: 'sleepAt',
      clockMin: 150,
      intent: 'main',
      profile: berlin,
      now: new Date('2026-03-28T22:00:00.000Z'),
    });
    expect(result.resolved.at).toBe('2026-03-29T01:30:00.000Z');
    expect(result.resolved.dstNote).toContain("doesn't exist");
    expect(result.resolved.dstNote).toContain('3:30 am');
  });
});

describe('intent override', () => {
  it('main at 3 pm is a daytime main sleep with the caveat', () => {
    const result = planSleep({ mode: 'sleepAt', clockMin: 900, intent: 'main', profile: plannerProfile(), now: NOW });
    expect(result.intent).toBe('main');
    expect(result.autoResolved).toBe(false);
    expect(result.caveats.map((c) => c.code)).toEqual(['daytime_main_sleep']);
    expect(result.options.map((o) => o.wake)).toEqual([
      '2026-06-10T22:45:00.000Z',
      '2026-06-11T00:15:00.000Z',
      '2026-06-10T21:15:00.000Z',
    ]);
    expect(result.daytimeMain).toBeNull();
  });

  it('nap override at 11:15 pm still returns nap options', () => {
    const result = planSleep({ mode: 'sleepAt', clockMin: 1395, intent: 'nap', profile: plannerProfile(), now: NOW });
    expect(result.intent).toBe('nap');
    // Full cycle ends 1:00 am, which is not within 4 hours before the 11:15 pm target bedtime.
    expect(result.options.map((o) => o.id)).toEqual(['full_cycle', 'power_nap']);
    expect(result.caveats).toEqual([]);
  });

  it('6-cycle preference reorders main options', () => {
    const p = plannerProfile({ preferredCycles: 6 });
    const result = planSleep({ mode: 'sleepAt', clockMin: 1305, intent: 'main', profile: p, now: NOW });
    expect(result.options.map((o) => o.id)).toEqual(['main_6', 'main_5', 'main_4']);
    expect(result.options[0].recommended).toBe(true);
  });

  it('formats times in 24h when the profile asks', () => {
    const p = plannerProfile({ timeFormat: '24h' });
    const result = planSleep({ mode: 'sleepAt', clockMin: 900, intent: 'auto', profile: p, now: NOW });
    expect(result.notes[0]).toContain('Your wake anchor is 07:00');
  });
});
