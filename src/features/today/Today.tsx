import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, ChevronRight, CloudDownload, Moon, Plus } from 'lucide-react';
import type { SleepLog } from '../../domain/types';
import {
  addLocalDays,
  daysBetween,
  formatClock,
  formatDuration,
  instantAtLocal,
  localDateOf,
  wrapClock,
} from '../../domain/time';
import { summarizeRegularity, isNightOnWindow } from '../../domain/regularity';
import { detectPatterns } from '../../domain/patterns';
import { buildRemPlan, isAutoMeasured } from '../../domain/remPlan';
import { companionPresence } from '../../domain/companion';
import { CLINICAL_COPY } from '../../domain/catalog';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import {
  createSleepLog,
  setOpenSession,
  startExperiment,
  toggleCheckin,
  updateProfile,
} from '../../data/actions';
import { Card, Button, Callout, Badge, SectionTitle, cx } from '../../ui/components/ui';
import { useToast } from '../../ui/components/Toast';
import { CloudCompanion } from '../../ui/companion/CloudCompanion';
import { SleepLogSheet } from '../shared/SleepLogSheet';
import { exportBackupToFile } from '../shared/backupActions';

function greeting(clockMin: number): string {
  const h = Math.floor(clockMin / 60);
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  if (h >= 17 && h < 22) return 'Good evening';
  return 'Hello';
}

export function Today() {
  const { loading, profile, logs, events, experiments, checkins, feedback, reports, meta, store } = useSomnia();
  const now = useNow(60_000);
  const { showToast } = useToast();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetExisting, setSheetExisting] = useState<SleepLog | null>(null);
  const [sheetInitial, setSheetInitial] = useState<{ sleepStart?: Date; wakeTime?: Date; kind?: 'night' | 'nap' }>();
  const [busy, setBusy] = useState(false);

  const tz = profile?.timezone ?? 'UTC';
  const today = localDateOf(now, tz);
  const nowClock = Math.floor((now.getTime() - instantAtLocal(today, 0, tz).getTime()) / 60_000) % 1440;

  const model = useMemo(() => {
    if (!profile) return null;
    const active = logs.filter((l) => !l.deletedAt);
    const activeEv = events.filter((e) => !e.deletedAt);
    const summary = summarizeRegularity({ logs: active, profile, now });
    const plan = buildRemPlan({ profile, logs: active, events: activeEv, experiments, checkins, feedback, now });
    const patterns = detectPatterns({ logs: active, events: activeEv, profile, now, feedback });
    const todayNight = active
      .filter((l) => l.kind === 'night' && l.localDate === today)
      .sort((a, b) => a.sleepStart.localeCompare(b.sleepStart))
      .pop();
    const latestReport = reports.slice().sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0] ?? null;
    const unreadReport = Boolean(latestReport && meta.lastReadReportWeek !== latestReport.weekStart);
    const todayLogState: 'none' | 'open' | 'complete' = meta.openSession
      ? 'open'
      : todayNight
        ? 'complete'
        : 'none';
    const onWindow = todayNight ? isNightOnWindow(todayNight, profile) : undefined;
    const recentFlagPattern =
      patterns.some((p) => p.severity === 'flag' && daysBetween(p.date, today) <= 1);
    const companion = companionPresence({
      now,
      profile,
      todayLog: { state: todayLogState, onWindow },
      hasActiveExperiments: plan.active.length > 0,
      allActiveCheckedIn: plan.active.length > 0 && plan.active.every((a) => a.progress.todayDone),
      recentFlagPattern,
      unreadReport,
      reportHeadline: latestReport?.payload.companion.headline ?? null,
    });
    return { active, summary, plan, patterns, todayNight, latestReport, unreadReport, companion };
  }, [profile, logs, events, experiments, checkins, feedback, reports, meta.openSession, meta.lastReadReportWeek, now, today]);

  if (loading || !profile || !model) {
    return <div className="text-ink-muted">Loading your day…</div>;
  }

  const { active, plan, latestReport, unreadReport, companion } = model;
  const fmt = (m: number) => formatClock(m, profile.timeFormat);
  const flagPending = profile.flags.length > 0 && !profile.flagsAcknowledgedAt;

  // Tonight's window
  const wakeLocalDate = (() => {
    // The next wake anchor: today if still ahead, otherwise tomorrow.
    const todayWake = instantAtLocal(today, profile.wakeAnchorMin, tz);
    return todayWake.getTime() > now.getTime() ? today : addLocalDays(today, 1);
  })();
  const bedDate = profile.targetBedtimeMin >= profile.wakeAnchorMin ? addLocalDays(wakeLocalDate, -1) : wakeLocalDate;
  const bedStart = instantAtLocal(bedDate, profile.targetBedtimeMin, tz);
  const wakeAt = instantAtLocal(wakeLocalDate, profile.wakeAnchorMin, tz);
  const windowOpen = now.getTime() >= bedStart.getTime() && now.getTime() <= bedStart.getTime() + 60 * 60_000;
  const windowClosed = now.getTime() > bedStart.getTime() + 60 * 60_000 && now.getTime() < wakeAt.getTime();

  const openSession = meta.openSession;
  const openStale = openSession ? now.getTime() - new Date(openSession.startedAt).getTime() > 16 * 3_600_000 : false;

  // Backup reminder
  const hasLogs = active.length > 0;
  const backupDue =
    hasLogs &&
    (!meta.lastBackupAt || now.getTime() - new Date(meta.lastBackupAt).getTime() >= 7 * 86_400_000) &&
    (!meta.lastBackupAt || active.some((l) => l.updatedAt > meta.lastBackupAt!)) &&
    !(meta.backupReminderSnoozedUntil && today <= meta.backupReminderSnoozedUntil);

  async function handleGoToSleep() {
    await setOpenSession({ startedAt: now.toISOString(), timezone: tz }, store);
    showToast({ message: "Sleep start saved. Tap I'm awake when you wake up." });
  }

  async function handleWakeUp() {
    if (!openSession) return;
    setBusy(true);
    try {
      const start = new Date(openSession.startedAt);
      if (now.getTime() <= start.getTime()) {
        showToast({ message: 'Wake time needs to be after the time you fell asleep.' });
        return;
      }
      if (now.getTime() - start.getTime() > 16 * 3_600_000) {
        setSheetInitial({ sleepStart: start, wakeTime: now });
        setSheetExisting(null);
        setSheetOpen(true);
        return;
      }
      await createSleepLog({ kind: 'night', sleepStart: start, wakeTime: now, timezone: tz }, now, store);
      await setOpenSession(null, store);
      showToast({ message: 'Sleep saved on this device.' });
    } catch {
      showToast({ message: "Couldn't save to this device. Check free storage space and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckin(expId: string, done: boolean) {
    const date = today;
    await toggleCheckin(expId, date, done, now, store);
    showToast({
      message: done ? 'Check-in saved.' : 'Check-in removed.',
      actionLabel: 'Undo',
      onAction: () => void toggleCheckin(expId, date, !done, now, store),
    });
  }

  async function handleAckFlags() {
    await updateProfile(profile!, { flagsAcknowledgedAt: now.toISOString() }, now, store);
    showToast({ message: 'Thanks. You can reopen the note any time in Patterns.' });
  }

  async function handleExportBackup() {
    const ok = await exportBackupToFile(store, now);
    if (ok) showToast({ message: 'Backup downloaded.' });
  }

  async function handleAddExperiment(key: import('../../domain/types').ExperimentKey) {
    if (plan.active.length >= 1) {
      showToast({ message: 'Finish or remove your current focus first.' });
      return;
    }
    await startExperiment(key, now, tz, store);
    showToast({ message: 'Added to this week’s plan.' });
  }

  const longDate = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now);

  const focus = plan.active[0] ?? null;
  const topSuggestion = !focus ? (plan.nextFocus ?? null) : null;
  const ideas = (focus ? plan.suggestions : plan.suggestions.filter((d) => d.key !== topSuggestion?.key)).slice(0, 2);
  const firstName = profile.displayName?.trim();

  return (
    <div className="mx-auto max-w-[980px] space-y-5">
      <header>
        <p className="text-sm text-ink-muted">{longDate}</p>
        <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">
          {firstName ? `${greeting(nowClock)}, ${firstName}` : greeting(nowClock)}
        </h1>
      </header>

      {flagPending && (
        <Callout
          tone="warning"
          title={CLINICAL_COPY.flagTitle}
          icon={<AlertTriangle size={18} aria-hidden="true" />}
          actions={
            <Button variant="secondary" size="sm" onClick={handleAckFlags}>
              {CLINICAL_COPY.flagAck}
            </Button>
          }
        >
          <p className="text-sm">{CLINICAL_COPY.flagBody}</p>
        </Callout>
      )}

      {backupDue && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3">
          <CloudDownload size={18} aria-hidden="true" className="shrink-0 text-ink-muted" />
          <p className="min-w-0 flex-1 text-sm text-ink">
            <span className="font-semibold">Back up your data to a file.</span>{' '}
            <span className="text-ink-muted">Everything stays on this device.</span>
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={handleExportBackup}>
              Export backup
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void store.setMeta('backupReminderSnoozedUntil', addLocalDays(today, 3))}
            >
              Later
            </Button>
          </div>
        </div>
      )}

      {unreadReport && latestReport && (
        <Link
          to={`/rhythm/reports/${latestReport.weekStart}`}
          className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-primary/40 bg-surface px-4 py-2.5 transition-colors duration-150 hover:bg-surface-2"
        >
          <span className="min-w-0 text-sm text-ink">
            <span className="font-semibold">Weekly report ready:</span>{' '}
            <span className="text-ink-muted">{latestReport.payload.companion.headline}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-primary-text" />
        </Link>
      )}

      <div className="mx-auto max-w-[720px] space-y-5">
        {/* Left column: right now */}
        <div className="space-y-5">
          <Card className="flex items-center gap-4">
            <div className="shrink-0">
              <CloudCompanion state={companion.state} size={80} />
            </div>
            <div className="min-w-0">
              <p className="text-[17px] font-medium leading-snug text-ink">{companion.line}</p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <Check size={14} aria-hidden="true" className="text-primary-text" />
                Saved on this device
              </p>
            </div>
          </Card>

          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-ink-muted">
                  {windowOpen ? 'Your window is open' : windowClosed ? 'Window closed' : 'Tonight'}
                </p>
                <p className="mt-1 font-mono text-[28px] font-semibold leading-tight text-ink">
                  Wake {fmt(profile.wakeAnchorMin)}
                </p>
              </div>
              <Moon size={22} aria-hidden="true" className={cx('mt-1 shrink-0', windowOpen ? 'text-primary-text' : 'text-ink-muted')} />
            </div>
            <p className="mt-2 text-[15px] text-ink">
              Lights out {fmt(profile.targetBedtimeMin)} to {fmt(wrapClock(profile.targetBedtimeMin + 30))}
            </p>
            <p className="mt-0.5 text-sm text-ink-muted">
              About {formatDuration(profile.preferredCycles * 90)} asleep. Your 7 to 9 hour range.
            </p>

            {windowOpen && (
              <p className="mt-2 text-sm font-medium text-primary-text">
                Your window is open. Lights out when you're ready.
              </p>
            )}
            {windowClosed && (
              <p className="mt-2 text-sm text-ink-muted">Rest now if you can. Your wake anchor is {fmt(profile.wakeAnchorMin)}.</p>
            )}

            {openStale && openSession ? (
              <Callout tone="info" className="mt-4" title="You have an unfinished sleep log">
                <p className="text-sm">
                  You started a sleep log {Math.max(1, Math.round((now.getTime() - new Date(openSession.startedAt).getTime()) / 86_400_000))} day(s) ago.
                  Finish or discard it.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      setSheetExisting(null);
                      setSheetInitial({ sleepStart: new Date(openSession.startedAt), wakeTime: now });
                      setSheetOpen(true);
                    }}
                  >
                    Finish log
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void setOpenSession(null, store);
                    }}
                  >
                    Discard
                  </Button>
                </div>
              </Callout>
            ) : (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {openSession ? (
                  <>
                    <Button full loading={busy} onClick={handleWakeUp} className="sm:w-auto">
                      I'm awake
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSheetExisting(null);
                        setSheetInitial({ sleepStart: new Date(openSession.startedAt), wakeTime: now });
                        setSheetOpen(true);
                      }}
                    >
                      Edit start time
                    </Button>
                  </>
                ) : (
                  <Button full onClick={handleGoToSleep} className="sm:w-auto">
                    Going to sleep now
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSheetExisting(null);
                    setSheetInitial(undefined);
                    setSheetOpen(true);
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                  Add a sleep or nap
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Right column: one focus, plus ideas */}
        <div className="space-y-5">
          <Card>
            <SectionTitle title="This week's focus" />
            {focus ? (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[17px] font-semibold text-ink">{focus.definition.title}</p>
                  <Badge>Grade {focus.definition.grade}</Badge>
                </div>
                <p className="mt-1 text-sm text-ink-muted">{focus.definition.how(profile)}</p>
                <div
                  className="mt-3 flex gap-1.5"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={focus.progress.targetDays}
                  aria-valuenow={focus.progress.completedDays}
                  aria-label="Days completed this week"
                >
                  {Array.from({ length: focus.progress.targetDays }, (_, i) => (
                    <span
                      key={i}
                      className={cx('h-2 flex-1 rounded-full', i < focus.progress.completedDays ? 'bg-primary' : 'bg-surface-2')}
                    />
                  ))}
                </div>
                <p className="mt-1.5 text-sm text-ink-muted">{focus.progress.completedDays} of {focus.progress.targetDays} days</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {isAutoMeasured(focus.key) ? (
                    <p className="text-sm text-ink-muted">
                      {focus.progress.todayDone ? 'On track today from your logs.' : 'Tracked automatically from your logs.'}
                    </p>
                  ) : (
                    <Button
                      size="sm"
                      variant={focus.progress.todayDone ? 'secondary' : 'primary'}
                      onClick={() => handleCheckin(focus.id, !focus.progress.todayDone)}
                    >
                      {focus.progress.todayDone && <Check size={16} aria-hidden="true" />}
                      Done today
                    </Button>
                  )}
                </div>
                <Link to="/plan" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
                  Open your plan <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </div>
            ) : topSuggestion ? (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[17px] font-semibold text-ink">{topSuggestion.title}</p>
                  <Badge tone="warning">Grade {topSuggestion.grade}</Badge>
                </div>
                <p className="mt-1 text-sm text-ink-muted">{topSuggestion.why}</p>
                <p className="mt-2 text-[15px] text-ink">{topSuggestion.how(profile)}</p>
                <Button className="mt-3" onClick={() => void handleAddExperiment(topSuggestion.key)}>
                  Start this plan
                </Button>
                <p className="mt-2 text-xs text-ink-muted">One focus at a time. You can change it later in Plan.</p>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">Nothing to add right now. Keep logging and check back after a week.</p>
            )}
          </Card>

          <Card>
            <SectionTitle title="More plans you can add" />
            <p className="text-sm text-ink-muted">
              {focus
                ? 'One focus at a time. Finish or remove your focus in Plan to switch.'
                : 'Prefer something else? Add one of these instead.'}
            </p>
            {ideas.length > 0 && (
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg">
                {ideas.map((def) => (
                  <li key={def.key} className="flex items-center gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[15px] font-semibold text-ink">{def.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
                        Grade {def.grade} · {def.why}
                      </p>
                    </div>
                    {!focus && (
                      <Button size="sm" variant="secondary" onClick={() => void handleAddExperiment(def.key)}>
                        <Plus size={15} aria-hidden="true" />
                        Add to plan
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Link to="/plan" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
              See all 9 plans and recommendations <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>

      <p className="border-t border-line pt-4 text-xs text-ink-muted">
        {CLINICAL_COPY.disclaimerShort} {CLINICAL_COPY.disclaimerFollow}
      </p>

      <SleepLogSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        timezone={tz}
        timeFormat={profile.timeFormat}
        referenceDate={today}
        initial={sheetInitial}
        existing={sheetExisting}
        onSaved={() => {
          if (meta.openSession) void setOpenSession(null, store);
        }}
      />
    </div>
  );
}
