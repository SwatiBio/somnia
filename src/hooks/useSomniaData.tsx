import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type {
  DayEvent,
  Experiment,
  ExperimentCheckin,
  MetaState,
  PatternFeedback,
  Profile,
  SleepLog,
  WeeklyReportRow,
} from '../domain/types';
import { appStore } from '../data/db';
import type { SomniaStore } from '../data/store';
import { ensureLatestReport } from '../data/reportJob';

export interface SomniaMeta {
  openSession: MetaState['openSession'];
  lastBackupAt: MetaState['lastBackupAt'];
  backupReminderSnoozedUntil: MetaState['backupReminderSnoozedUntil'];
  lastReadReportWeek: MetaState['lastReadReportWeek'];
  installCardDismissed: MetaState['installCardDismissed'];
}

export interface SomniaData {
  loading: boolean;
  profile: Profile | null;
  logs: SleepLog[];
  events: DayEvent[];
  experiments: Experiment[];
  checkins: ExperimentCheckin[];
  feedback: PatternFeedback[];
  reports: WeeklyReportRow[];
  meta: SomniaMeta;
  store: SomniaStore;
}

export const EMPTY_META: SomniaMeta = {
  openSession: null,
  lastBackupAt: null,
  backupReminderSnoozedUntil: null,
  lastReadReportWeek: null,
  installCardDismissed: false,
};

const EMPTY: SomniaData = {
  loading: true,
  profile: null,
  logs: [],
  events: [],
  experiments: [],
  checkins: [],
  feedback: [],
  reports: [],
  meta: EMPTY_META,
  store: appStore,
};

const SomniaContext = createContext<SomniaData>(EMPTY);

export function SomniaProvider({ children }: { children: ReactNode }) {
  const data = useLiveQuery(async () => {
    const [
      profile,
      logs,
      events,
      experiments,
      checkins,
      feedback,
      reports,
      openSession,
      lastBackupAt,
      backupReminderSnoozedUntil,
      lastReadReportWeek,
      installCardDismissed,
    ] = await Promise.all([
      appStore.getProfile(),
      appStore.listSleepLogs(),
      appStore.listDayEvents(),
      appStore.listExperiments(),
      appStore.listCheckins(),
      appStore.listPatternFeedback(),
      appStore.listReports(),
      appStore.getMeta('openSession'),
      appStore.getMeta('lastBackupAt'),
      appStore.getMeta('backupReminderSnoozedUntil'),
      appStore.getMeta('lastReadReportWeek'),
      appStore.getMeta('installCardDismissed'),
    ]);
    return {
      profile,
      logs,
      events,
      experiments,
      checkins,
      feedback,
      reports,
      meta: {
        openSession,
        lastBackupAt,
        backupReminderSnoozedUntil,
        lastReadReportWeek,
        installCardDismissed,
      } satisfies SomniaMeta,
    };
  }, []);

  const onboarding = data?.profile?.onboardingCompletedAt ?? null;
  const reportCount = data?.reports.length ?? 0;

  useEffect(() => {
    if (!onboarding) return;
    void ensureLatestReport(appStore, new Date()).catch(() => undefined);
  }, [onboarding, reportCount]);

  const value: SomniaData = data
    ? {
        loading: false,
        profile: data.profile ?? null,
        logs: data.logs,
        events: data.events,
        experiments: data.experiments,
        checkins: data.checkins,
        feedback: data.feedback,
        reports: data.reports,
        meta: data.meta,
        store: appStore,
      }
    : EMPTY;

  return <SomniaContext.Provider value={value}>{children}</SomniaContext.Provider>;
}

export function useSomnia(): SomniaData {
  return useContext(SomniaContext);
}

/** Non-deleted helpers used across screens. */
export function activeLogs(logs: SleepLog[]): SleepLog[] {
  return logs.filter((l) => !l.deletedAt);
}

export function activeEvents(events: DayEvent[]): DayEvent[] {
  return events.filter((e) => !e.deletedAt);
}
