// Dev/test-only seed helper. Never imported by production code paths except a guarded hook in main.tsx.

import type { DayEvent, Experiment, ExperimentCheckin, Profile, SleepLog } from '../domain/types';
import { addLocalDays, instantAtLocal, localDateOf } from '../domain/time';
import { preferredCyclesForNeed, scheduleFromWakeAnchor } from '../domain/planner';
import type { SomniaStore } from './store';

function uid(prefix: string, n: number): string {
  return `${prefix}-demo-${n}`;
}

/** Seed a realistic 14-day demo profile into the given store. Deterministic. */
export async function seedDemoData(store: SomniaStore, now: Date): Promise<{ logs: number }> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const today = localDateOf(now, tz);
  const wakeAnchorMin = 420;
  const latency = 15;
  const sleepNeedMin = 480;
  const preferredCycles = preferredCyclesForNeed(sleepNeedMin);
  const { targetBedtimeMin } = scheduleFromWakeAnchor(wakeAnchorMin, latency, preferredCycles);
  const iso = now.toISOString();

  const profile: Profile = {
    id: 'local',
    displayName: 'Sam',
    companionName: null,
    timezone: tz,
    wakeAnchorMin,
    targetBedtimeMin,
    preferredCycles,
    sleepLatencyMin: latency,
    sleepNeedMin,
    chronotype: 'intermediate',
    timeFormat: '12h',
    temperatureUnit: 'C',
    flags: [],
    flagsAcknowledgedAt: null,
    onboardingAnswers: {
      usualBedtimeMin: 23 * 60,
      usualWakeMin: 7 * 60,
      freeDayWakeMin: 8 * 60 + 30,
      latencyChoice: '10-20',
      sleepNeedMin,
      caffeineCups: 2,
      lastCaffeineMin: 14 * 60,
      alcoholNightsPerWeek: 1,
      habits: ['screens_in_bed'],
      sleepiness: 'sometimes',
      fellAsleepDrivingOrWorking: false,
      snoringOrGasping: 'no',
      noticedBreathingPauses: 'no',
      goals: ['regularity', 'alertness'],
      ageBand: '25-44',
    },
    onboardingCompletedAt: addLocalDays(today, -20) + 'T09:00:00.000Z',
    createdAt: iso,
    updatedAt: iso,
  };
  const logs: SleepLog[] = [];
  const events: DayEvent[] = [];
  let logSeq = 0;
  let evtSeq = 0;

  for (let i = 13; i >= 0; i--) {
    const date = addLocalDays(today, -i);
    const day = 13 - i + 1; // 1..14
    // Mostly steady 23:10 -> 07:00; a couple of later nights and one short night for pattern/interest.
    let startMin = 23 * 60 + 10;
    let wakeMin = wakeAnchorMin;
    if (day === 5) {
      startMin = 23 * 60 + 55;
      wakeMin = wakeAnchorMin + 35;
    }
    if (day === 9) {
      startMin = 1 * 60 + 20;
      wakeMin = wakeAnchorMin + 80;
    }
    if (day === 12) {
      startMin = 23 * 60 + 20;
      wakeMin = wakeAnchorMin + 10;
    }
    const startDate = startMin >= wakeMin ? addLocalDays(date, -1) : date;
    const sleepStart = instantAtLocal(startDate, startMin, tz);
    const wakeTime = instantAtLocal(date, wakeMin, tz);
    logSeq += 1;
    logs.push({
      id: uid('log', logSeq),
      kind: 'night',
      sleepStart: sleepStart.toISOString(),
      wakeTime: wakeTime.toISOString(),
      localDate: date,
      timezone: tz,
      quality: day === 9 ? 2 : day === 5 ? 3 : 4,
      awakenings: day === 9 ? 2 : 0,
      note: null,
      createdAt: wakeTime.toISOString(),
      updatedAt: wakeTime.toISOString(),
      deletedAt: null,
    });
    if (day === 4 || day === 10) {
      // Events happen on the evening before the wake date (the evening of the sleep start).
      const eve = addLocalDays(date, -1);
      const cAt = instantAtLocal(eve, 20 * 60, tz);
      evtSeq += 1;
      events.push({
        id: uid('evt', evtSeq),
        occurredAt: cAt.toISOString(),
        localDate: eve,
        timezone: tz,
        type: 'caffeine',
        amount: '1 cup',
        note: null,
        createdAt: cAt.toISOString(),
        updatedAt: cAt.toISOString(),
        deletedAt: null,
      });
      if (day === 10) {
        const aAt = instantAtLocal(eve, 21 * 60 + 30, tz);
        evtSeq += 1;
        events.push({
          id: uid('evt', evtSeq),
          occurredAt: aAt.toISOString(),
          localDate: eve,
          timezone: tz,
          type: 'alcohol',
          amount: '1 glass',
          note: null,
          createdAt: aAt.toISOString(),
          updatedAt: aAt.toISOString(),
          deletedAt: null,
        });
      }
    }
  }
  for (const l of logs) await store.upsertSleepLog(l);
  for (const e of events) await store.upsertDayEvent(e);

  const expStart = addLocalDays(today, -2);
  const exp: Experiment = {
    id: 'exp-demo-1',
    key: 'morning_light',
    status: 'active',
    startDate: expStart,
    endDate: addLocalDays(expStart, 6),
    createdAt: iso,
    updatedAt: iso,
  };
  await store.upsertExperiment(exp);
  const checkins: ExperimentCheckin[] = [];
  for (let i = 2; i >= 1; i--) {
    const d = addLocalDays(today, -i);
    checkins.push({
      id: uid('chk', i),
      experimentId: exp.id,
      localDate: d,
      done: true,
      createdAt: iso,
      updatedAt: iso,
    });
  }
  for (const c of checkins) await store.upsertCheckin(c);
  // Write the profile last so the report job sees the full seeded dataset when it runs.
  await store.saveProfile(profile);

  return { logs: logs.length };
}
