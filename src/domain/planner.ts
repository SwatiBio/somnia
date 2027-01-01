// The sleep planner. One deep module hides cycle math, nap vs main classification,
// late-nap guard, daytime main-sleep caveat, wake-at shift rule, and option ordering.

import type { ClockMin, ISODate, ISODateTime, Profile, TimeFormat, Tz } from './types';
import {
  circularDiffMin,
  formatClock,
  formatDateLabel,
  localClockMin,
  localDateOf,
  resolveNextLocal,
  wrapClock,
} from './time';

export const CYCLE_MIN = 90;
export const POWER_NAP_MIN = 20;
export const POWER_NAP_ASLEEP_EST = 12;
export const NAP_LATE_GUARD_MIN = 240;

export type PlannerMode = 'sleepAt' | 'wakeAt';
export type PlannerIntent = 'auto' | 'nap' | 'main';
export type RemHint = 'unlikely' | 'possible' | 'likely_with_full_night';
export type PlanOptionId = 'power_nap' | 'full_cycle' | 'main_4' | 'main_5' | 'main_6';
export type CaveatCode = 'late_full_cycle_nap' | 'daytime_main_sleep';

export interface PlanOption {
  id: PlanOptionId;
  kind: 'nap' | 'main';
  title: string;
  lightsOut: ISODateTime;
  wake: ISODateTime;
  lightsOutClockMin: ClockMin;
  wakeClockMin: ClockMin;
  timeInBedMin: number;
  asleepMin: number;
  cycles: number | null;
  remHint: RemHint;
  remLabel: string;
  recommended: boolean;
  reason: string;
  note: string | null;
}

export interface PlannerCaveat {
  code: CaveatCode;
  message: string;
}

export interface PlannerResolved {
  at: ISODateTime;
  localDate: ISODate;
  shiftedDays: number;
  dateLabel: string;
  dstNote: string | null;
}

export interface PlannerResult {
  mode: PlannerMode;
  intent: 'nap' | 'main';
  autoResolved: boolean;
  options: PlanOption[]; // recommended first
  caveats: PlannerCaveat[];
  notes: string[];
  daytimeMain: { wakeOptions: PlanOption[]; caveat: string } | null;
  resolved: PlannerResolved;
}

export type PlannerProfile = Pick<
  Profile,
  | 'timezone'
  | 'wakeAnchorMin'
  | 'targetBedtimeMin'
  | 'sleepLatencyMin'
  | 'preferredCycles'
  | 'timeFormat'
>;

export interface PlannerInput {
  mode: PlannerMode;
  clockMin: ClockMin;
  intent: PlannerIntent;
  profile: PlannerProfile;
  now: Date;
}

export const CAVEAT_MESSAGES: Record<CaveatCode, string> = {
  late_full_cycle_nap:
    'This nap ends close to your bedtime. The 20-minute reset is less likely to steal your sleepiness tonight.',
  daytime_main_sleep:
    'A main sleep that starts during your day runs against your body clock. Choose this only if your schedule requires daytime sleep.',
};

export const REASONS: Record<PlanOptionId, string> = {
  power_nap: 'A short nap limits grogginess and takes the edge off sleepiness.',
  full_cycle: 'One full 90-minute cycle gives you a chance to reach REM in the final third.',
  main_5: 'Five 90-minute cycles give you about 7 h 30 m of sleep, inside the 7 to 9 hour range.',
  main_6: 'Six cycles adds a full cycle if you are catching up on sleep or feel best on 8 to 9 hours.',
  main_4: 'Four cycles is the minimum option. Use it only when time is short.',
};

export const NOTES: Record<PlanOptionId, string | null> = {
  power_nap: 'A 20-minute nap rarely reaches REM.',
  full_cycle: 'Expect up to 15 minutes of grogginess after waking.',
  main_4: null,
  main_5: null,
  main_6: null,
};

export const REM_LABELS: Record<RemHint, string> = {
  unlikely: 'REM unlikely',
  possible: 'REM possible in final third',
  likely_with_full_night: 'REM more likely with a full night',
};

const TITLES: Record<PlanOptionId, string> = {
  power_nap: 'Quick reset',
  full_cycle: 'Nap, one full cycle',
  main_4: '4 cycles',
  main_5: '5 cycles',
  main_6: '6 cycles',
};

export function preferredCyclesForNeed(sleepNeedMin: number): 5 | 6 {
  return sleepNeedMin >= 510 ? 6 : 5;
}

export function scheduleFromWakeAnchor(
  wakeAnchorMin: ClockMin,
  sleepLatencyMin: number,
  preferredCycles: number,
): { targetBedtimeMin: ClockMin } {
  return {
    targetBedtimeMin: wrapClock(wakeAnchorMin - sleepLatencyMin - CYCLE_MIN * preferredCycles),
  };
}

function addMinutes(at: Date, minutes: number): Date {
  return new Date(at.getTime() + minutes * 60_000);
}

function mod(a: number, m: number): number {
  return ((a % m) + m) % m;
}

/** True when clockMin falls inside the circular interval [start, start + length). */
function withinNightWindow(clockMin: ClockMin, p: PlannerProfile): boolean {
  const start = wrapClock(p.targetBedtimeMin - 90);
  const end = wrapClock(p.wakeAnchorMin + 60);
  const length = mod(end - start, 1440);
  const offset = mod(clockMin - start, 1440);
  return offset <= length;
}

interface OptionSpec {
  id: PlanOptionId;
  kind: 'nap' | 'main';
  lightsOut: Date;
  wake: Date;
  timeInBedMin: number;
  asleepMin: number;
  cycles: number | null;
  remHint: RemHint;
  recommended: boolean;
}

function makeOption(spec: OptionSpec, tz: Tz): PlanOption {
  return {
    id: spec.id,
    kind: spec.kind,
    title: TITLES[spec.id],
    lightsOut: spec.lightsOut.toISOString(),
    wake: spec.wake.toISOString(),
    lightsOutClockMin: localClockMin(spec.lightsOut, tz),
    wakeClockMin: localClockMin(spec.wake, tz),
    timeInBedMin: spec.timeInBedMin,
    asleepMin: spec.asleepMin,
    cycles: spec.cycles,
    remHint: spec.remHint,
    remLabel: REM_LABELS[spec.remHint],
    recommended: spec.recommended,
    reason: REASONS[spec.id],
    note: NOTES[spec.id],
  };
}

function mainSpec(
  cycles: 4 | 5 | 6,
  lightsOut: Date,
  latency: number,
  recommended: boolean,
): OptionSpec {
  const id = `main_${cycles}` as PlanOptionId;
  return {
    id,
    kind: 'main',
    lightsOut,
    wake: addMinutes(lightsOut, latency + CYCLE_MIN * cycles),
    timeInBedMin: latency + CYCLE_MIN * cycles,
    asleepMin: CYCLE_MIN * cycles,
    cycles,
    remHint: 'likely_with_full_night',
    recommended,
  };
}

function buildMainOptions(
  lightsOut: Date,
  profile: PlannerProfile,
  recommendedCycles: 4 | 5 | 6,
): PlanOption[] {
  const all = ([4, 5, 6] as const).map((n) =>
    mainSpec(n, lightsOut, profile.sleepLatencyMin, n === recommendedCycles),
  );
  // Preferred first, then the remaining two with the longer one first.
  const preferredId = `main_${recommendedCycles}` as PlanOptionId;
  const rest = all.filter((o) => o.id !== preferredId).sort((a, b) => (b.cycles ?? 0) - (a.cycles ?? 0));
  const first = all.find((o) => o.id === preferredId)!;
  return [first, ...rest].map((o) => makeOption(o, profile.timezone));
}

function resolveDateLabel(at: Date, tz: Tz, now: Date): string {
  return formatDateLabel(at, tz, now);
}

function buildNotes(
  profile: PlannerProfile,
  extra: string[] = [],
): string[] {
  const fmt: TimeFormat = profile.timeFormat;
  return [
    `Your wake anchor is ${formatClock(profile.wakeAnchorMin, fmt)}. Keep it within 30 minutes, even after a short night.`,
    `Calculated from a 90-minute sleep cycle and your ${profile.sleepLatencyMin}-minute fall-asleep estimate. Individual nights vary.`,
    ...extra,
  ];
}

export function planSleep(input: PlannerInput): PlannerResult {
  const { mode, intent, profile, now } = input;
  const tz = profile.timezone;

  if (mode === 'wakeAt') {
    let resolved = resolveNextLocal(input.clockMin, tz, now);
    // If even the 4-cycle bedtime has already passed (or is under 30 minutes away),
    // move the wake to the following day.
    const earliestDuration = profile.sleepLatencyMin + CYCLE_MIN * 4;
    let earliestBed = addMinutes(resolved.at, -earliestDuration);
    if (earliestBed.getTime() < now.getTime() + 30 * 60_000) {
      resolved = resolveNextLocal(input.clockMin, tz, new Date(resolved.at.getTime() + 60_000));
      earliestBed = addMinutes(resolved.at, -earliestDuration);
    }
    const wakeAt = resolved.at;
    const bedtimes = ([4, 5, 6] as const).map((n) => ({
      n,
      lightsOut: addMinutes(wakeAt, -(profile.sleepLatencyMin + CYCLE_MIN * n)),
    }));
    const preferred = profile.preferredCycles;
    const ordered = [
      ...bedtimes.filter((b) => b.n === preferred),
      ...bedtimes.filter((b) => b.n !== preferred).sort((a, b) => b.n - a.n),
    ];
    const options = ordered.map(({ n, lightsOut }) => {
      const spec: OptionSpec = {
        id: `main_${n}` as PlanOptionId,
        kind: 'main',
        lightsOut,
        wake: wakeAt,
        timeInBedMin: profile.sleepLatencyMin + CYCLE_MIN * n,
        asleepMin: CYCLE_MIN * n,
        cycles: n,
        remHint: 'likely_with_full_night',
        recommended: n === preferred,
      };
      return makeOption(spec, tz);
    });
    return {
      mode,
      intent: 'main',
      autoResolved: false,
      options,
      caveats: [],
      notes: buildNotes(profile, ['These bedtimes protect at least 4 full cycles before your wake time.']),
      daytimeMain: null,
      resolved: {
        at: resolved.iso,
        localDate: resolved.localDate,
        shiftedDays: resolved.shiftedDays,
        dateLabel: resolveDateLabel(resolved.at, tz, now),
        dstNote: resolved.dstNote,
      },
    };
  }

  // mode === 'sleepAt'
  const resolved = resolveNextLocal(input.clockMin, tz, now);
  const sleepAt = resolved.at;
  const isNight = withinNightWindow(localClockMin(sleepAt, tz), profile);
  const autoResolved = intent === 'auto';
  const resolvedIntent: 'nap' | 'main' = autoResolved ? (isNight ? 'main' : 'nap') : intent;

  const caveats: PlannerCaveat[] = [];
  let options: PlanOption[];
  let daytimeMain: PlannerResult['daytimeMain'] = null;

  if (resolvedIntent === 'nap') {
    const latency = profile.sleepLatencyMin;
    const wakePower = addMinutes(sleepAt, POWER_NAP_MIN);
    const wakeFull = addMinutes(sleepAt, latency + CYCLE_MIN);
    const powerSpec: OptionSpec = {
      id: 'power_nap',
      kind: 'nap',
      lightsOut: sleepAt,
      wake: wakePower,
      timeInBedMin: POWER_NAP_MIN,
      asleepMin: POWER_NAP_ASLEEP_EST,
      cycles: null,
      remHint: 'unlikely',
      recommended: false,
    };
    const fullSpec: OptionSpec = {
      id: 'full_cycle',
      kind: 'nap',
      lightsOut: sleepAt,
      wake: wakeFull,
      timeInBedMin: latency + CYCLE_MIN,
      asleepMin: CYCLE_MIN,
      cycles: 1,
      remHint: 'possible',
      recommended: false,
    };
    const diffToBed = circularDiffMin(profile.targetBedtimeMin, localClockMin(wakeFull, tz));
    const late = diffToBed > 0 && diffToBed <= NAP_LATE_GUARD_MIN;
    if (late) {
      powerSpec.recommended = true;
      caveats.push({ code: 'late_full_cycle_nap', message: CAVEAT_MESSAGES.late_full_cycle_nap });
      options = [makeOption(powerSpec, tz), makeOption(fullSpec, tz)];
    } else {
      fullSpec.recommended = true;
      options = [makeOption(fullSpec, tz), makeOption(powerSpec, tz)];
    }
    daytimeMain = {
      wakeOptions: buildMainOptions(sleepAt, profile, profile.preferredCycles),
      caveat: CAVEAT_MESSAGES.daytime_main_sleep,
    };
  } else {
    options = buildMainOptions(sleepAt, profile, profile.preferredCycles);
    if (!isNight) {
      caveats.push({ code: 'daytime_main_sleep', message: CAVEAT_MESSAGES.daytime_main_sleep });
    }
  }

  return {
    mode,
    intent: resolvedIntent,
    autoResolved,
    options,
    caveats,
    notes: buildNotes(profile),
    daytimeMain,
    resolved: {
      at: resolved.iso,
      localDate: resolved.localDate,
      shiftedDays: resolved.shiftedDays,
      dateLabel: resolveDateLabel(resolved.at, tz, now),
      dstNote: resolved.dstNote,
    },
  };
}

/** Total minutes between lights out and wake for an option (for UI rails). */
export function optionSpanMin(option: PlanOption): number {
  return Math.round((new Date(option.wake).getTime() - new Date(option.lightsOut).getTime()) / 60_000);
}

export function isClockInWindow(clockMin: ClockMin, startMin: ClockMin, endMin: ClockMin): boolean {
  const length = mod(endMin - startMin, 1440);
  return mod(clockMin - startMin, 1440) <= length;
}

export function localDateLabel(at: ISODateTime, tz: Tz, now: Date): string {
  return formatDateLabel(new Date(at), tz, now);
}

export function dateOfInstant(at: ISODateTime, tz: Tz): ISODate {
  return localDateOf(new Date(at), tz);
}
