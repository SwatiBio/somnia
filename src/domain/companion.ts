// The companion: deterministic state and line engine. Never guilt-based, never medical.

import type { CompanionState, Profile } from './types';
import {
  COMPANION_TEMPLATE_LINES,
  FALLBACK_COMPANION_NAME,
  renderCompanionLine,
} from './catalog';
import { localClockMin, localDateOf, wrapClock } from './time';
import { formatClock } from './time';

export type CompanionProfile = Pick<
  Profile,
  | 'timezone'
  | 'wakeAnchorMin'
  | 'targetBedtimeMin'
  | 'timeFormat'
  | 'companionName'
  | 'flags'
  | 'flagsAcknowledgedAt'
>;

export interface CompanionPresenceInput {
  now: Date;
  profile: CompanionProfile;
  todayLog: { state: 'none' | 'open' | 'complete'; onWindow?: boolean };
  hasActiveExperiments: boolean;
  allActiveCheckedIn: boolean;
  recentFlagPattern: boolean;
  unreadReport: boolean;
  reportHeadline?: string | null;
}

export interface CompanionPresence {
  state: CompanionState;
  line: string;
  reportLine?: string;
}

/** Companion name: trimmed user name, or "your cloud" when unset/blank. */
export function companionDisplayName(profile: Pick<Profile, 'companionName'>): string {
  const trimmed = profile.companionName?.trim() ?? '';
  return trimmed.length > 0 ? trimmed.slice(0, 24) : FALLBACK_COMPANION_NAME;
}

export function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function mod(a: number, m: number): number {
  return ((a % m) + m) % m;
}

export function isSleepyWindow(clockMin: number, profile: Pick<Profile, 'targetBedtimeMin' | 'wakeAnchorMin'>): boolean {
  const start = wrapClock(profile.targetBedtimeMin - 90);
  const length = mod(profile.wakeAnchorMin - start, 1440);
  const offset = mod(clockMin - start, 1440);
  return offset < length;
}

export function isBrightWindow(clockMin: number, profile: Pick<Profile, 'wakeAnchorMin'>): boolean {
  const offset = mod(clockMin - profile.wakeAnchorMin, 1440);
  return offset <= 240;
}

export function companionStateFor(input: CompanionPresenceInput): CompanionState {
  const { profile, todayLog } = input;
  if (profile.flags.length > 0 && profile.flagsAcknowledgedAt == null) return 'concerned';
  if (input.unreadReport) return 'cheering';
  if (input.recentFlagPattern) return 'concerned';
  if (
    (todayLog.state === 'complete' && todayLog.onWindow === true) ||
    (input.hasActiveExperiments && input.allActiveCheckedIn)
  ) {
    return 'cheering';
  }
  if (todayLog.state === 'complete' && todayLog.onWindow === false) return 'calm';
  const clock = localClockMin(input.now, profile.timezone);
  if (isSleepyWindow(clock, profile)) return 'sleepy';
  if (isBrightWindow(clock, profile)) return 'bright';
  return 'calm';
}

export function companionPresence(input: CompanionPresenceInput): CompanionPresence {
  const state = companionStateFor(input);
  const tz = input.profile.timezone;
  const date = localDateOf(input.now, tz);

  if (state === 'cheering' && input.unreadReport && input.reportHeadline) {
    return { state, line: input.reportHeadline, reportLine: input.reportHeadline };
  }

  const templates = COMPANION_TEMPLATE_LINES[state];
  const index = fnv1aHash(`${date}|${state}`) % templates.length;
  const line = renderCompanionLine(templates[index], input.profile);
  return { state, line };
}

export function companionHeading(profile: Pick<Profile, 'companionName'>): string {
  const name = companionDisplayName(profile);
  if (name === FALLBACK_COMPANION_NAME) return 'Your cloud today';
  return `${name} today`;
}

/** Small display helper used in Planner notes and reports. */
export function clockLabel(profile: Pick<Profile, 'timeFormat'>, clockMin: number): string {
  return formatClock(clockMin, profile.timeFormat);
}
