// Estimated circadian markers relative to the user's schedule. Estimates, not measurements.

import type { ClockMin, Profile } from './types';
import { formatClock, wrapClock } from './time';

export type CircadianMarkerKey = 'morning_light' | 'melatonin_rise' | 'core_temp_low' | 'wake_rise';

export interface CircadianMarker {
  key: CircadianMarkerKey;
  label: string;
  startMin: ClockMin;
  endMin: ClockMin;
  tone: 'accent' | 'info';
  description: string;
}

export function circadianMarkers(
  profile: Pick<Profile, 'wakeAnchorMin' | 'targetBedtimeMin' | 'timeFormat'>,
): CircadianMarker[] {
  const fmt = (m: number) => formatClock(m, profile.timeFormat);
  const lightStart = profile.wakeAnchorMin;
  const lightEnd = wrapClock(profile.wakeAnchorMin + 60);
  const melatoninStart = wrapClock(profile.targetBedtimeMin - 120);
  const tempLow = wrapClock(profile.wakeAnchorMin - 120);
  return [
    {
      key: 'morning_light',
      label: 'Morning light',
      startMin: lightStart,
      endMin: lightEnd,
      tone: 'accent',
      description: `Get 10 to 20 minutes of outdoor light between ${fmt(lightStart)} and ${fmt(lightEnd)}. Morning light is the strongest cue for your clock.`,
    },
    {
      key: 'melatonin_rise',
      label: 'Melatonin rise',
      startMin: melatoninStart,
      endMin: profile.targetBedtimeMin,
      tone: 'info',
      description: `Melatonin rises around ${fmt(melatoninStart)}, about 2 hours before your ${fmt(profile.targetBedtimeMin)} target bedtime. Dim lights and wrap up screens before this line.`,
    },
    {
      key: 'core_temp_low',
      label: 'Core temperature low',
      startMin: tempLow,
      endMin: profile.wakeAnchorMin,
      tone: 'info',
      description: `Core body temperature is estimated to be lowest around ${fmt(tempLow)}, about 2 hours before you wake. Sleepiness is often strongest here.`,
    },
    {
      key: 'wake_rise',
      label: 'Alertness rise',
      startMin: profile.wakeAnchorMin,
      endMin: lightEnd,
      tone: 'accent',
      description: `Alertness rises around your ${fmt(profile.wakeAnchorMin)} wake anchor. Daylight and movement now reinforce it.`,
    },
  ];
}

export const CIRCADIAN_ESTIMATE_NOTE =
  'These are estimated from your schedule, not measured. Real timing varies between people by 1 to 2 hours.';
