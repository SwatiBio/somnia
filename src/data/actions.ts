// Write actions used by screens. Each action builds the record, stamps updatedAt, and persists via the store.

import type {
  DayEvent,
  DayEventType,
  Experiment,
  ExperimentCheckin,
  ExperimentKey,
  PatternFeedback,
  PatternKind,
  Profile,
  SleepKind,
  SleepLog,
} from '../domain/types';
import { addLocalDays, localDateOf } from '../domain/time';
import { appStore } from './db';
import type { SomniaStore } from './store';

function uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface NewSleepLogInput {
  kind: SleepKind;
  sleepStart: Date;
  wakeTime: Date;
  timezone: string;
  quality?: 1 | 2 | 3 | 4 | 5 | null;
  awakenings?: number | null;
  note?: string | null;
}

export async function createSleepLog(
  input: NewSleepLogInput,
  now: Date,
  store: SomniaStore = appStore,
): Promise<SleepLog> {
  const stamp = now.toISOString();
  const log: SleepLog = {
    id: uuid(),
    kind: input.kind,
    sleepStart: input.sleepStart.toISOString(),
    wakeTime: input.wakeTime.toISOString(),
    localDate: localDateOf(input.wakeTime, input.timezone),
    timezone: input.timezone,
    quality: input.quality ?? null,
    awakenings: input.awakenings ?? null,
    note: input.note?.trim() ? input.note.trim().slice(0, 140) : null,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  };
  await store.upsertSleepLog(log);
  return log;
}

export async function updateSleepLog(
  log: SleepLog,
  patch: Partial<Pick<SleepLog, 'kind' | 'sleepStart' | 'wakeTime' | 'quality' | 'awakenings' | 'note'>>,
  now: Date,
  store: SomniaStore = appStore,
): Promise<SleepLog> {
  const next: SleepLog = {
    ...log,
    ...patch,
    localDate: localDateOf(new Date(patch.wakeTime ?? log.wakeTime), log.timezone),
    updatedAt: now.toISOString(),
  };
  await store.upsertSleepLog(next);
  return next;
}

export async function deleteSleepLog(log: SleepLog, now: Date, store: SomniaStore = appStore): Promise<void> {
  await store.upsertSleepLog({ ...log, deletedAt: now.toISOString(), updatedAt: now.toISOString() });
}

export async function createDayEvent(
  input: { type: DayEventType; occurredAt: Date; timezone: string; amount?: string | null; note?: string | null },
  now: Date,
  store: SomniaStore = appStore,
): Promise<DayEvent> {
  const stamp = now.toISOString();
  const event: DayEvent = {
    id: uuid(),
    occurredAt: input.occurredAt.toISOString(),
    localDate: localDateOf(input.occurredAt, input.timezone),
    timezone: input.timezone,
    type: input.type,
    amount: input.amount?.trim() ? input.amount.trim().slice(0, 40) : null,
    note: input.note?.trim() ? input.note.trim().slice(0, 100) : null,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  };
  await store.upsertDayEvent(event);
  return event;
}

export async function deleteDayEvent(event: DayEvent, now: Date, store: SomniaStore = appStore): Promise<void> {
  await store.upsertDayEvent({ ...event, deletedAt: now.toISOString(), updatedAt: now.toISOString() });
}

export async function startExperiment(
  key: ExperimentKey,
  now: Date,
  timezone: string,
  store: SomniaStore = appStore,
): Promise<Experiment> {
  const stamp = now.toISOString();
  const today = localDateOf(now, timezone);
  const row: Experiment = {
    id: uuid(),
    key,
    status: 'active',
    startDate: today,
    endDate: addLocalDays(today, 6),
    createdAt: stamp,
    updatedAt: stamp,
  };
  await store.upsertExperiment(row);
  return row;
}

export async function setExperimentStatus(
  exp: Experiment,
  status: Experiment['status'],
  now: Date,
  store: SomniaStore = appStore,
): Promise<Experiment> {
  const next: Experiment = { ...exp, status, updatedAt: now.toISOString() };
  await store.upsertExperiment(next);
  return next;
}

export async function toggleCheckin(
  experimentId: string,
  localDate: string,
  done: boolean,
  now: Date,
  store: SomniaStore = appStore,
): Promise<ExperimentCheckin> {
  const existing = (await store.listCheckins()).find(
    (c) => c.experimentId === experimentId && c.localDate === localDate,
  );
  const stamp = now.toISOString();
  if (existing) {
    const next: ExperimentCheckin = { ...existing, done, updatedAt: stamp };
    await store.upsertCheckin(next);
    return next;
  }
  const row: ExperimentCheckin = {
    id: uuid(),
    experimentId,
    localDate,
    done,
    createdAt: stamp,
    updatedAt: stamp,
  };
  await store.upsertCheckin(row);
  return row;
}

export async function setPatternFeedback(
  kind: PatternKind,
  localDate: string,
  status: 'confirmed' | 'dismissed',
  now: Date,
  store: SomniaStore = appStore,
): Promise<PatternFeedback> {
  const existing = (await store.listPatternFeedback()).find(
    (f) => f.kind === kind && f.localDate === localDate,
  );
  const stamp = now.toISOString();
  if (existing) {
    const next: PatternFeedback = { ...existing, status, updatedAt: stamp };
    await store.upsertPatternFeedback(next);
    return next;
  }
  const row: PatternFeedback = {
    id: uuid(),
    kind,
    localDate,
    status,
    createdAt: stamp,
    updatedAt: stamp,
  };
  await store.upsertPatternFeedback(row);
  return row;
}

export async function updateProfile(
  profile: Profile,
  patch: Partial<Profile>,
  now: Date,
  store: SomniaStore = appStore,
): Promise<Profile> {
  const next: Profile = { ...profile, ...patch, id: 'local', updatedAt: now.toISOString() };
  await store.saveProfile(next);
  return next;
}

export async function markReportRead(weekStart: string, store: SomniaStore = appStore): Promise<void> {
  await store.setMeta('lastReadReportWeek', weekStart);
}

export async function setOpenSession(
  session: { startedAt: string; timezone: string } | null,
  store: SomniaStore = appStore,
): Promise<void> {
  await store.setMeta('openSession', session);
}
