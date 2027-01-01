// Domain types. Pure data: no React, no Dexie, no browser APIs.

export type ClockMin = number; // 0..1439, local wall-clock minutes (fractions allowed for midpoints)
export type ISODate = string; // 'YYYY-MM-DD'
export type ISODateTime = string; // ISO 8601 instant
export type Tz = string; // IANA timezone, e.g. 'Europe/Berlin'
export type TimeFormat = '12h' | '24h';
export type CompanionState = 'calm' | 'bright' | 'sleepy' | 'cheering' | 'concerned' | 'thinking';
export type Band = 'baseline' | 'irregular' | 'building' | 'steady' | 'strong';
export type EvidenceGrade = 'A' | 'B' | 'C';

export type ClinicalFlag =
  | 'snoring_gasping'
  | 'breathing_pauses'
  | 'sleepy_driving_working'
  | 'frequent_sleepiness';

export interface OnboardingAnswers {
  usualBedtimeMin: ClockMin | null;
  usualWakeMin: ClockMin | null;
  freeDayWakeMin: ClockMin | null;
  latencyChoice: '<10' | '10-20' | '20-40' | '40+' | null;
  sleepNeedMin: number | null;
  caffeineCups: 0 | 1 | 2 | 3 | null;
  lastCaffeineMin: ClockMin | null;
  alcoholNightsPerWeek: number | null;
  habits: Array<'screens_in_bed' | 'late_meals' | 'rotating_shifts' | 'none'>;
  sleepiness: 'rarely' | 'sometimes' | 'often' | null;
  fellAsleepDrivingOrWorking: boolean | null;
  snoringOrGasping: 'no' | 'yes' | 'unsure' | null;
  noticedBreathingPauses: 'no' | 'yes' | 'unsure' | null;
  goals: Array<'alertness' | 'regularity' | 'quality' | 'shifts' | 'understanding'>;
  ageBand: '18-24' | '25-44' | '45-64' | '65+' | 'under-18' | null;
}

export interface Profile {
  id: 'local';
  displayName: string | null;
  companionName: string | null; // null or blank displays as "your cloud"
  timezone: Tz;
  wakeAnchorMin: ClockMin;
  targetBedtimeMin: ClockMin; // derived: wrap(wakeAnchorMin - (sleepLatencyMin + 90 * preferredCycles))
  preferredCycles: 4 | 5 | 6; // 6 when sleepNeedMin >= 510, else 5
  sleepLatencyMin: 5 | 15 | 30 | 45;
  sleepNeedMin: number; // 420..540 in 30-minute steps
  chronotype: 'early' | 'intermediate' | 'late' | null;
  timeFormat: TimeFormat;
  temperatureUnit: 'C' | 'F';
  flags: ClinicalFlag[];
  flagsAcknowledgedAt: ISODateTime | null;
  onboardingAnswers: OnboardingAnswers | null;
  onboardingCompletedAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type SleepKind = 'night' | 'nap';

export interface SleepLog {
  id: string;
  kind: SleepKind;
  sleepStart: ISODateTime;
  wakeTime: ISODateTime;
  localDate: ISODate; // date of wakeTime in `timezone` at time of write
  timezone: Tz;
  quality: 1 | 2 | 3 | 4 | 5 | null;
  awakenings: number | null;
  note: string | null; // <= 140 chars
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt: ISODateTime | null;
}

export type DayEventType =
  | 'caffeine'
  | 'alcohol'
  | 'exercise'
  | 'screen'
  | 'meal'
  | 'stress'
  | 'travel'
  | 'illness'
  | 'shift'
  | 'other';

export interface DayEvent {
  id: string;
  occurredAt: ISODateTime;
  localDate: ISODate;
  timezone: Tz;
  type: DayEventType;
  amount: string | null; // <= 40 chars
  note: string | null; // <= 100 chars
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt: ISODateTime | null;
}

export type ExperimentKey =
  | 'anchor_wake'
  | 'morning_light'
  | 'caffeine_cutoff'
  | 'alcohol_free'
  | 'wind_down_30'
  | 'nap_guardrail'
  | 'consistent_bed_window'
  | 'cool_dark_quiet'
  | 'earlier_meal';

export interface Experiment {
  id: string;
  key: ExperimentKey;
  status: 'suggested' | 'active' | 'done' | 'dismissed';
  startDate: ISODate | null;
  endDate: ISODate | null; // startDate + 6 days for a 7-day run
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ExperimentCheckin {
  id: string;
  experimentId: string;
  localDate: ISODate;
  done: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type PatternKind =
  | 'short_night'
  | 'short_sleep_streak'
  | 'long_night'
  | 'late_onset'
  | 'wake_drift'
  | 'late_caffeine'
  | 'evening_alcohol'
  | 'late_nap'
  | 'long_nap'
  | 'missing_logs'
  | 'weekend_shift'
  | 'shift_pattern';

export type PatternSeverity = 'info' | 'notice' | 'flag';

export interface Pattern {
  kind: PatternKind;
  severity: PatternSeverity;
  title: string;
  evidence: string;
  suggestion: string;
  date: ISODate;
  count: number;
  experimentKey: ExperimentKey | null;
  confirmed: boolean;
}

export interface PatternFeedback {
  id: string;
  kind: PatternKind;
  localDate: ISODate; // date of the dismissed/confirmed pattern
  status: 'confirmed' | 'dismissed';
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ExperimentDef {
  key: ExperimentKey;
  title: string;
  grade: EvidenceGrade;
  area: 'morning' | 'day' | 'evening' | 'night';
  why: string;
  how: (profile: Profile) => string;
  sourceRefs: string[];
  autoMeasured: boolean;
}

export interface ReportNightly {
  localDate: ISODate;
  asleepMin: number | null;
  onWindow: boolean | null;
}

export interface ReportExperiment {
  key: ExperimentKey;
  title: string;
  adherencePct: number | null;
  verdict: 'stuck-with-it' | 'partly' | 'not-enough-data';
  note: string;
}

export interface ReportPayload {
  weekStart: ISODate;
  weekEnd: ISODate;
  generatedAt: ISODateTime;
  dataQuality: 'good' | 'partial' | 'baseline';
  nightsLogged: number;
  napsLogged: number;
  duration: { meanMin: number | null; nights7hPlus: number; deltaMin: number | null };
  regularity: {
    sri: number | null;
    score: number | null;
    band: Band;
    wakeSdMin: number | null;
    midpointMeanMin: number | null;
    socialJetlagMin: number | null;
    deltaScore: number | null;
    deltaDurationMin: number | null;
  };
  remSupport: {
    score: number | null;
    delta: number | null;
    parts: {
      duration: number;
      regularity: number;
      timing: number;
      substances: number;
      windDown: number;
    } | null;
  };
  nightly: ReportNightly[];
  patterns: Pattern[];
  experiments: ReportExperiment[];
  nextFocus: ExperimentKey | null;
  companion: { state: CompanionState; headline: string; body: string };
}

export interface WeeklyReportRow {
  id: string; // `report_${weekStart}`
  weekStart: ISODate;
  payload: ReportPayload;
  generatedAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface MetaState {
  openSession: { startedAt: ISODateTime; timezone: Tz } | null;
  lastBackupAt: ISODateTime | null;
  backupReminderSnoozedUntil: ISODate | null;
  lastReadReportWeek: ISODate | null;
  installCardDismissed: boolean;
  schemaVersion: number;
}
