import { describe, expect, it } from 'vitest';
import {
  buildOptionIcs,
  buildScheduleIcs,
  foldIcsLine,
  formatIcsUtc,
  icsEscape,
} from '../../../src/data/ics';
import { makeProfile } from '../../helpers';

describe('ICS formatting', () => {
  it('formats UTC timestamps', () => {
    expect(formatIcsUtc(new Date('2026-06-10T13:00:00.000Z'))).toBe('20260610T130000Z');
  });

  it('escapes text and strips line breaks', () => {
    expect(icsEscape('a,b;c\\d\r\ne')).toBe('a\\,b\\;c\\\\d e');
  });

  it('folds long lines at 75 octets with CRLF + space', () => {
    const folded = foldIcsLine('A'.repeat(160));
    const lines = folded.split('\r\n');
    expect(lines[0]).toHaveLength(75);
    expect(lines[1].startsWith(' ')).toBe(true);
    expect(lines.every((l) => l.length <= 75)).toBe(true);
    expect(lines.join('').replace(/ /g, '')).toBe('A'.repeat(160));
  });
});

describe('planner option ICS', () => {
  it('converts the 3 pm full-cycle nap to UTC in Berlin summer', () => {
    // 15:00 CEST = 13:00Z, 16:45 CEST = 14:45Z
    const ics = buildOptionIcs({
      profile: { timezone: 'Europe/Berlin', timeFormat: '12h' },
      lightsOut: new Date('2026-06-10T13:00:00.000Z'),
      wake: new Date('2026-06-10T14:45:00.000Z'),
      kind: 'nap',
      now: new Date('2026-06-10T10:00:00.000Z'),
    });
    expect(ics).toContain('DTSTART:20260610T130000Z');
    expect(ics).toContain('DTEND:20260610T144500Z');
    expect(ics).toContain('SUMMARY:Somnia nap');
    expect(ics).toContain('UID:somnia-option-nap-2026-06-10T13:00:00.000Z@somnia.app');
  });

  it('converts the 3 pm full-cycle nap to UTC in Berlin winter', () => {
    // 15:00 CET = 14:00Z, 16:45 CET = 15:45Z
    const ics = buildOptionIcs({
      profile: { timezone: 'Europe/Berlin', timeFormat: '12h' },
      lightsOut: new Date('2026-01-15T14:00:00.000Z'),
      wake: new Date('2026-01-15T15:45:00.000Z'),
      kind: 'nap',
      now: new Date('2026-01-15T10:00:00.000Z'),
    });
    expect(ics).toContain('DTSTART:20260115T140000Z');
    expect(ics).toContain('DTEND:20260115T154500Z');
  });
});

describe('schedule ICS', () => {
  it('emits three events per night with stable UIDs and CRLF endings', () => {
    const profile = makeProfile({ timezone: 'Europe/Berlin' });
    const ics = buildScheduleIcs({
      profile,
      startDate: '2026-06-10',
      nights: 7,
      now: new Date('2026-06-10T10:00:00.000Z'),
    });
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(21);
    expect(ics).toContain('UID:somnia-2026-06-10-winddown@somnia.app');
    expect(ics).toContain('UID:somnia-2026-06-10-lightsout@somnia.app');
    expect(ics).toContain('UID:somnia-2026-06-11-wake@somnia.app');
    expect(ics).not.toMatch(/[^\r]\n/); // all line breaks are CRLF

    // 2026-06-10 23:15 CEST = 21:15Z lights out; wind-down 22:45 CEST = 20:45Z.
    expect(ics).toContain('DTSTART:20260610T204500Z');
    expect(ics).toContain('DTEND:20260610T211500Z');
    expect(ics).toContain('DTSTART:20260610T211500Z');
    // Wake anchor 07:00 CEST on Jun 11 = 05:00Z.
    expect(ics).toContain('DTSTART:20260611T050000Z');

    // Physical lines fit the 75-octet fold rule.
    const physical = ics.split('\r\n');
    expect(physical.every((l) => l.length <= 75)).toBe(true);
  });

  it('handles DST spring-forward nights without shifting the anchor', () => {
    const profile = makeProfile({ timezone: 'Europe/Berlin' });
    const ics = buildScheduleIcs({
      profile,
      startDate: '2026-03-28',
      nights: 2,
      now: new Date('2026-03-28T10:00:00.000Z'),
    });
    // 2026-03-28 23:15 CET = 22:15Z; 2026-03-29 wake 07:00 CEST = 05:00Z.
    expect(ics).toContain('DTSTART:20260328T221500Z');
    expect(ics).toContain('DTSTART:20260329T050000Z');
    // 2026-03-29 23:15 CEST = 21:15Z; 2026-03-30 wake 07:00 CEST = 05:00Z.
    expect(ics).toContain('DTSTART:20260329T211500Z');
    expect(ics).toContain('DTSTART:20260330T050000Z');
  });
});
