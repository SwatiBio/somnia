import { describe, expect, it } from 'vitest';
import {
  companionDisplayName,
  companionHeading,
  companionPresence,
  companionStateFor,
} from '../../../src/domain/companion';
import type { CompanionPresenceInput } from '../../../src/domain/companion';
import { makeProfile } from '../../helpers';

function base(overrides: Partial<CompanionPresenceInput> = {}): CompanionPresenceInput {
  return {
    now: new Date('2026-06-15T12:00:00.000Z'), // 12:00 UTC, midday
    profile: makeProfile(),
    todayLog: { state: 'none' },
    hasActiveExperiments: false,
    allActiveCheckedIn: false,
    recentFlagPattern: false,
    unreadReport: false,
    reportHeadline: null,
    ...overrides,
  };
}

describe('companion naming', () => {
  it('defaults to "your cloud" when unset or blank', () => {
    expect(companionDisplayName(makeProfile({ companionName: null }))).toBe('your cloud');
    expect(companionDisplayName(makeProfile({ companionName: '' }))).toBe('your cloud');
    expect(companionDisplayName(makeProfile({ companionName: '   ' }))).toBe('your cloud');
  });

  it('trims and caps a user-set name', () => {
    expect(companionDisplayName(makeProfile({ companionName: '  Nimbus  ' }))).toBe('Nimbus');
    expect(companionDisplayName(makeProfile({ companionName: 'A'.repeat(40) }))).toHaveLength(24);
  });

  it('headings use the name or default', () => {
    expect(companionHeading(makeProfile())).toBe('Your cloud today');
    expect(companionHeading(makeProfile({ companionName: 'Nimbus' }))).toBe('Nimbus today');
  });
});

describe('companion state priority', () => {
  it('pending clinician flags win over everything', () => {
    const input = base({
      profile: makeProfile({ flags: ['snoring_gasping'] }),
      unreadReport: true,
      reportHeadline: 'Headline',
    });
    expect(companionStateFor(input)).toBe('concerned');
    expect(
      companionStateFor({ ...input, profile: makeProfile({ flags: ['snoring_gasping'], flagsAcknowledgedAt: '2026-06-01T00:00:00.000Z' }) }),
    ).toBe('cheering');
  });

  it('unread report cheers and uses the report headline', () => {
    const p = companionPresence(base({ unreadReport: true, reportHeadline: 'Your rhythm got steadier this week.' }));
    expect(p.state).toBe('cheering');
    expect(p.line).toBe('Your rhythm got steadier this week.');
    expect(p.reportLine).toBe('Your rhythm got steadier this week.');
  });

  it('recent flag pattern makes the companion concerned', () => {
    expect(companionStateFor(base({ recentFlagPattern: true }))).toBe('concerned');
  });

  it('an on-window log or all check-ins done cheers', () => {
    expect(companionStateFor(base({ todayLog: { state: 'complete', onWindow: true } }))).toBe('cheering');
    expect(
      companionStateFor(base({ hasActiveExperiments: true, allActiveCheckedIn: true })),
    ).toBe('cheering');
    // No active experiments means "all checked in" does not count.
    expect(
      companionStateFor(base({ hasActiveExperiments: false, allActiveCheckedIn: true })),
    ).toBe('calm');
  });

  it('an off-window log is calm, never scolding', () => {
    const input = base({
      now: new Date('2026-06-15T22:30:00.000Z'), // sleepy window would otherwise apply
      todayLog: { state: 'complete', onWindow: false },
    });
    expect(companionStateFor(input)).toBe('calm');
    expect(companionPresence(input).line).not.toMatch(/fail|should|bad/i);
  });

  it('uses the sleepy window (targetBedtime - 90m to wake anchor)', () => {
    // 23:15 target -> sleepy from 21:45. 07:00 anchor ends the window.
    expect(companionStateFor(base({ now: new Date('2026-06-15T22:00:00.000Z') }))).toBe('sleepy'); // 22:00
    expect(companionStateFor(base({ now: new Date('2026-06-16T03:00:00.000Z') }))).toBe('sleepy'); // 03:00
    expect(companionStateFor(base({ now: new Date('2026-06-16T06:59:00.000Z') }))).toBe('sleepy'); // 06:59
  });

  it('is bright for four hours after the wake anchor', () => {
    // wake anchor 07:00 -> bright 07:00..11:00
    expect(companionStateFor(base({ now: new Date('2026-06-15T07:00:00.000Z') }))).toBe('bright');
    expect(companionStateFor(base({ now: new Date('2026-06-15T10:59:00.000Z') }))).toBe('bright');
    expect(companionStateFor(base({ now: new Date('2026-06-15T11:01:00.000Z') }))).toBe('calm');
  });

  it('is calm in the middle of the day', () => {
    expect(companionStateFor(base({ now: new Date('2026-06-15T12:00:00.000Z') }))).toBe('calm');
  });
});

describe('companion lines', () => {
  it('replaces anchor and bedtime tokens', () => {
    const morning = companionPresence(base({ now: new Date('2026-06-15T08:00:00.000Z') }));
    expect(morning.state).toBe('bright');
    expect(morning.line).not.toContain('{anchor}');
    expect(morning.line).not.toContain('{bedtime}');
  });

  it('is deterministic for the same local date and state', () => {
    const a = companionPresence(base());
    const b = companionPresence(base());
    expect(a.line).toBe(b.line);
    const nextDay = companionPresence(base({ now: new Date('2026-06-16T12:00:00.000Z') }));
    expect(typeof nextDay.line).toBe('string');
    expect(nextDay.line.length).toBeGreaterThan(0);
  });
});
