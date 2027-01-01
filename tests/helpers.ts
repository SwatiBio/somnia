import type {
  DayEvent,
  Experiment,
  ExperimentCheckin,
  ISODate,
  Profile,
  SleepLog,
} from '../src/domain/types';
import { addLocalDays, startOfLocalDay } from '../src/domain/time';

export const NOW = new Date('2026-06-15T12:00:00.000Z'); // Monday

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq}`;
}

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'local',
    displayName: null,
    companionName: null,
    timezone: 'UTC',
    wakeAnchorMin: 420, // 7:00 am
    targetBedtimeMin: 1395, // 11:15 pm
    preferredCycles: 5,
    sleepLatencyMin: 15,
    sleepNeedMin: 480,
    chronotype: null,
    timeFormat: '12h',
    temperatureUnit: 'C',
    flags: [],
    flagsAcknowledgedAt: null,
    onboardingAnswers: null,
    onboardingCompletedAt: null,
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    ...overrides,
  };
}

/** Build an instant for a local wall time. Tests use UTC unless a tz is passed. */
export function instant(date: ISODate, hm: string, tz = 'UTC'): string {
  const [h, m] = hm.split(':').map(Number);
  // For UTC this is trivial; for other zones use startOfLocalDay + minutes.
  const dayStart = startOfLocalDay(date, tz).getTime();
  return new Date(dayStart + (h * 60 + m) * 60_000).toISOString();
}

export interface LogOpts {
  id?: string;
  kind?: 'night' | 'nap';
  quality?: 1 | 2 | 3 | 4 | 5 | null;
  awakenings?: number | null;
  note?: string | null;
  tz?: string;
  localDate?: ISODate;
  deletedAt?: string | null;
}

/**
 * Build a sleep log attributed to the wake date.
 * If start time is later on the clock than wake time (e.g. 23:00 -> 07:00), sleep starts the previous day.
 */
export function mkLog(wakeDate: ISODate, startHM: string, wakeHM: string, opts: LogOpts = {}): SleepLog {
  const tz = opts.tz ?? 'UTC';
  const { addDays } = timeHelpers();
  const toMinutes = (hm: string): number => {
    const [h, m] = hm.split(':').map(Number);
    return h * 60 + m;
  };
  // If the start clock is later than the wake clock (or equal, e.g. 22:00 -> 22:00), sleep starts the previous day.
  const startDate = toMinutes(startHM) >= toMinutes(wakeHM) ? addDays(wakeDate, -1) : wakeDate;
  const sleepStart = instant(startDate, startHM, tz);
  const wakeTime = instant(wakeDate, wakeHM, tz);
  return {
    id: opts.id ?? nextId(`log-${wakeDate}-${startHM}`),
    kind: opts.kind ?? 'night',
    sleepStart,
    wakeTime,
    localDate: opts.localDate ?? wakeDate,
    timezone: tz,
    quality: opts.quality ?? null,
    awakenings: opts.awakenings ?? null,
    note: opts.note ?? null,
    createdAt: wakeTime,
    updatedAt: wakeTime,
    deletedAt: opts.deletedAt ?? null,
  };
}

export function mkEvent(
  date: ISODate,
  hm: string,
  type: DayEvent['type'],
  overrides: Partial<DayEvent> = {},
): DayEvent {
  const tz = overrides.timezone ?? 'UTC';
  const occurredAt = instant(date, hm, tz);
  return {
    id: nextId(`evt-${date}-${hm}-${type}`),
    occurredAt,
    localDate: date,
    timezone: tz,
    type,
    amount: null,
    note: null,
    createdAt: occurredAt,
    updatedAt: occurredAt,
    deletedAt: null,
    ...overrides,
  };
}

export function mkExperiment(overrides: Partial<Experiment> & Pick<Experiment, 'key' | 'status'>): Experiment {
  return {
    id: `exp-${overrides.key}-${overrides.status}`,
    startDate: null,
    endDate: null,
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    ...overrides,
  };
}

export function mkCheckin(
  experimentId: string,
  localDate: ISODate,
  done = true,
): ExperimentCheckin {
  return {
    id: `chk-${experimentId}-${localDate}`,
    experimentId,
    localDate,
    done,
    createdAt: `${localDate}T12:00:00.000Z`,
    updatedAt: `${localDate}T12:00:00.000Z`,
  };
}

export function timeHelpers() {
  return {
    addDays: (d: ISODate, n: number) => addLocalDays(d, n),
  };
}
