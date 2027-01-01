// ICS generator. Pure and testable: all times are converted to UTC instants.

import type { ISODate, Profile, Tz } from '../domain/types';
import { addLocalDays, formatClock, instantAtLocal } from '../domain/time';

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

export function formatIcsUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

export function icsEscape(text: string): string {
  return text
    .replace(/\r?\n/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Fold content lines at 75 octets per RFC 5545 using CRLF + a leading space. */
export function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [line.slice(0, 75)];
  let rest = line.slice(75);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  return parts.join('\r\n');
}

interface VeventInput {
  uid: string;
  start: Date;
  end: Date;
  summary: string;
  description: string;
  dtstamp: Date;
}

function veventLines(input: VeventInput): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:${input.uid}`,
    `DTSTAMP:${formatIcsUtc(input.dtstamp)}`,
    `DTSTART:${formatIcsUtc(input.start)}`,
    `DTEND:${formatIcsUtc(input.end)}`,
    `SUMMARY:${icsEscape(input.summary)}`,
    `DESCRIPTION:${icsEscape(input.description)}`,
    'END:VEVENT',
  ];
}

function calendar(events: string[][]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Somnia//Somnia 1.0//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Somnia',
    ...events.flat(),
    'END:VCALENDAR',
  ];
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

export interface ScheduleIcsInput {
  profile: Pick<Profile, 'timezone' | 'wakeAnchorMin' | 'targetBedtimeMin' | 'timeFormat'>;
  startDate: ISODate;
  nights?: number;
  now?: Date;
}

/** Three VEVENTs per night for `nights` nights starting on `startDate` (local). */
export function buildScheduleIcs(input: ScheduleIcsInput): string {
  const { profile, startDate, nights = 7, now = new Date() } = input;
  const tz: Tz = profile.timezone;
  const fmt = profile.timeFormat;
  const events: string[][] = [];

  for (let i = 0; i < nights; i++) {
    const date = addLocalDays(startDate, i);
    const wakeDate = addLocalDays(date, 1);
    const lightsOut = instantAtLocal(date, profile.targetBedtimeMin, tz);
    const windStart = new Date(lightsOut.getTime() - 30 * 60_000);
    const wake = instantAtLocal(wakeDate, profile.wakeAnchorMin, tz);

    events.push(
      veventLines({
        uid: `somnia-${date}-winddown@somnia.app`,
        start: windStart,
        end: lightsOut,
        summary: 'Somnia wind-down',
        description: `Dim the lights and step away from bright screens before your ${formatClock(profile.targetBedtimeMin, fmt)} target bedtime.`,
        dtstamp: now,
      }),
    );
    events.push(
      veventLines({
        uid: `somnia-${date}-lightsout@somnia.app`,
        start: lightsOut,
        end: new Date(lightsOut.getTime() + 15 * 60_000),
        summary: 'Somnia lights out',
        description: `Target lights-out for a ${formatClock(profile.wakeAnchorMin, fmt)} wake anchor.`,
        dtstamp: now,
      }),
    );
    events.push(
      veventLines({
        uid: `somnia-${wakeDate}-wake@somnia.app`,
        start: wake,
        end: new Date(wake.getTime() + 15 * 60_000),
        summary: 'Somnia wake anchor',
        description: 'Wake within 30 minutes of this anchor. Get a few minutes of daylight when you can.',
        dtstamp: now,
      }),
    );
  }

  return calendar(events);
}

export interface OptionIcsInput {
  profile: Pick<Profile, 'timezone' | 'timeFormat'>;
  lightsOut: Date;
  wake: Date;
  kind: 'night' | 'nap';
  title?: string;
  now?: Date;
}

/** Single VEVENT for a planner option. */
export function buildOptionIcs(input: OptionIcsInput): string {
  const now = input.now ?? new Date();
  const date = input.lightsOut.toISOString();
  const summary = input.title ?? (input.kind === 'nap' ? 'Somnia nap' : 'Somnia sleep');
  return calendar([
    veventLines({
      uid: `somnia-option-${input.kind}-${date}@somnia.app`,
      start: input.lightsOut,
      end: input.wake,
      summary,
      description: 'Planned with the Somnia sleep planner.',
      dtstamp: now,
    }),
  ]);
}
