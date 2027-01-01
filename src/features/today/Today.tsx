import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  CloudDownload,
  Moon,
  Plus,
  Sun,
} from 'lucide-react';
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
import { summarizeRegularity, isNightOnWindow, sriBandLabel } from '../../domain/regularity';
import { detectPatterns } from '../../domain/patterns';
import { buildRemPlan, isAutoMeasured } from '../../domain/remPlan';
import { companionPresence } from '../../domain/companion';
import { CLINICAL_COPY } from '../../domain/catalog';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import {
  createSleepLog,
  setOpenSession,
  toggleCheckin,
  updateProfile,
} from '../../data/actions';
import { Card, Button, Callout, Badge, EmptyState, SectionTitle, cx } from '../../ui/components/ui';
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
  const navigate = useNavigate();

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
    const todayAnyLog = active.some((l) => l.localDate === today);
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
    return { active, summary, plan, patterns, todayNight, todayAnyLog, latestReport, unreadReport, companion };
  }, [profile, logs, events, experiments, checkins, feedback, reports, meta.openSession, meta.lastReadReportWeek, now, today]);

  if (loading || !profile || !model) {
    return <div className="text-ink-muted">Loading your day…</div>;
  }

  const { active, summary, plan, patterns, todayNight, todayAnyLog, latestReport, unreadReport, companion } = model;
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

  const focus = plan.active[0] ?? null;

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

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.8fr)] lg:gap-6">
      {/* Left column */}
      <div className="space-y-5">
        <div>
          <p className="text-base text-ink-muted">{greeting(nowClock)}</p>
          <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">
            {profile.displayName?.trim() ? `${greeting(nowClock)}, ${profile.displayName.trim()}` : greeting(nowClock)}
          </h1>
        </div>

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

        {/* Companion hero */}
        <Card className="flex items-center gap-4 sm:gap-5">
          <div className="shrink-0">
            <CloudCompanion state={companion.state} size={96} />
          </div>
          <div className="min-w-0">
            <p className="text-[17px] font-medium leading-snug text-ink">{companion.line}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <Check size={14} aria-hidden="true" className="text-primary-text" />
              Saved on this device
            </p>
          </div>
        </Card>

        {/* Tonight card */}
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-ink-muted">
                {windowOpen ? 'Your window is open' : windowClosed ? 'Window closed' : 'Tonight'}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular text-ink">Wake {fmt(profile.wakeAnchorMin)}</p>
            </div>
            <Moon size={22} aria-hidden="true" className={cx('shrink-0', windowOpen ? 'text-primary-text' : 'text-ink-muted')} />
          </div>
          <div className="mt-3 space-y-1.5 text-[15px]">
            <p className="text-ink">
              Lights out {fmt(profile.targetBedtimeMin)} to {fmt(wrapClock(profile.targetBedtimeMin + 30))}
            </p>
            <p className="text-sm text-ink-muted">
              {formatDuration(profile.sleepLatencyMin + profile.preferredCycles * 90)} in bed, about{' '}
              {formatDuration(profile.preferredCycles * 90)} asleep. Your 7 to 9 hour range.
            </p>
          </div>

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
                  <Button loading={busy} onClick={handleWakeUp}>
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
                <Button onClick={handleGoToSleep}>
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

        {/* Weekly report ready */}
        {unreadReport && latestReport && (
          <Card className="border-primary/40">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-ink-muted">Weekly report ready</p>
                <p className="mt-1 text-[17px] font-semibold text-ink">{latestReport.payload.companion.headline}</p>
                <p className="mt-1 text-sm text-ink-muted">{latestReport.payload.companion.body}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate(`/rhythm/reports/${latestReport.weekStart}`)}>
                Read
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* Right column */}
      <div className="space-y-5">
        {backupDue && (
          <Card className="border-line">
            <div className="flex items-start gap-3">
              <CloudDownload size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">Back up your data to a file.</p>
                <p className="mt-0.5 text-sm text-ink-muted">Everything stays on this device.</p>
                <div className="mt-3 flex flex-wrap gap-2">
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
            </div>
          </Card>
        )}

        {/* Consistency mini */}
        <Card>
          <SectionTitle title="Consistency" />
          {summary.regularityScore != null ? (
            <div className="space-y-2">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular text-ink">{summary.regularityScore}</span>
                <span className="text-sm text-ink-muted">/ 100</span>
                <Badge tone={summary.band === 'strong' || summary.band === 'steady' ? 'success' : 'warning'}>
                  {sriBandLabel(summary.band)}
                </Badge>
              </div>
              <p className="text-sm text-ink-muted">
                {summary.regularityScore >= 70
                  ? "You're asleep and awake at about the same times each day."
                  : 'Your timing is still settling. Regular wake times help most.'}
              </p>
              {summary.wakeSdMin != null && (
                <p className="text-sm text-ink-muted">Wake times vary by {Math.round(summary.wakeSdMin)} min.</p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-ink-muted">Log 3 nights to see your regularity.</p>
              <div className="flex gap-1.5" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={cx('size-2.5 rounded-full', i < Math.min(3, summary.nightsLogged) ? 'bg-primary' : 'bg-surface-2')}
                  />
                ))}
              </div>
            </div>
          )}
          <Link to="/rhythm/consistency" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
            See your consistency <ChevronRight size={16} aria-hidden="true" />
          </Link>
        </Card>

        {/* This week's focus */}
        <Card>
          <SectionTitle title="This week's focus" />
          {focus ? (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[17px] font-semibold text-ink">{focus.definition.title}</p>
                <Badge>Grade {focus.definition.grade}</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-muted">{focus.definition.how(profile)}</p>
              <div className="mt-3 flex gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={focus.progress.targetDays} aria-valuenow={focus.progress.completedDays} aria-label="Days completed this week">
                {Array.from({ length: focus.progress.targetDays }, (_, i) => (
                  <span
                    key={i}
                    className={cx('h-2 flex-1 rounded-full', i < focus.progress.completedDays ? 'bg-primary' : 'bg-surface-2')}
                  />
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {isAutoMeasured(focus.key) ? (
                  <p className="text-sm text-ink-muted">
                    {focus.progress.todayDone ? 'On track today from your logs.' : 'Tracked from your logs. Check the full plan.'}
                  </p>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant={focus.progress.todayDone ? 'secondary' : 'primary'}
                      onClick={() => handleCheckin(focus.id, !focus.progress.todayDone)}
                    >
                      {focus.progress.todayDone ? (
                        <>
                          <Check size={16} aria-hidden="true" /> Done today
                        </>
                      ) : (
                        'Done today'
                      )}
                    </Button>
                    {!focus.progress.todayDone && (
                      <span className="text-sm text-ink-muted">Not today is fine too.</span>
                    )}
                  </>
                )}
              </div>
              <Link to="/plan" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
                Open your plan <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
          ) : plan.nextFocus ? (
            <div>
              <p className="text-[17px] font-semibold text-ink">{plan.nextFocus.title}</p>
              <p className="mt-1 text-sm text-ink-muted">{plan.nextFocus.why}</p>
              <Link to="/plan" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
                See your plan <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">Your plan is ready.</p>
          )}
        </Card>

        {/* Insight card */}
        <Card>
          <SectionTitle title="One thing to know" />
          {patterns[0] && !patterns[0].confirmed ? (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[17px] font-semibold text-ink">{patterns[0].title}</p>
                <Badge tone={patterns[0].severity === 'flag' ? 'danger' : patterns[0].severity === 'notice' ? 'warning' : 'info'}>
                  {patterns[0].severity === 'flag' ? 'Notice' : patterns[0].severity === 'notice' ? 'Heads up' : 'Info'}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-ink-muted">{patterns[0].evidence}</p>
              <p className="mt-1.5 text-sm text-ink">{patterns[0].suggestion}</p>
              <Link to="/rhythm/patterns" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
                See patterns <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
          ) : !todayAnyLog ? (
            <div className="flex items-start gap-3">
              <Sun size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" />
              <div>
                <p className="text-sm text-ink">
                  {hasLogs
                    ? 'Nothing logged yet today. When you wake up, tap I\'m awake and your rhythm keeps taking shape.'
                    : 'Nothing logged yet. When you wake up, tap I\'m awake and your rhythm starts taking shape.'}
                </p>
                <Link to="/planner" className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
                  Plan a nap or sleep <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              {todayNight
                ? `Logged ${formatDuration(Math.max(0, Math.round((new Date(todayNight.wakeTime).getTime() - new Date(todayNight.sleepStart).getTime()) / 60_000)))} in bed today. Keep logging and your weekly report will pull it together.`
                : 'One night at a time. Small repeats are how timing sticks.'}
            </p>
          )}
        </Card>

        {!hasLogs && (
          <EmptyState
            title="Your baseline starts tonight"
            icon={<Moon size={22} aria-hidden="true" />}
            action={
              <Button variant="secondary" size="sm" onClick={() => setSheetOpen(true)}>
                Add a sleep or nap
              </Button>
            }
          >
            Finish tonight's window, then log when you wake up. Three nights unlock your regularity score.
          </EmptyState>
        )}

        <p className="text-xs text-ink-muted">
          {CLINICAL_COPY.disclaimerShort} {CLINICAL_COPY.disclaimerFollow}
        </p>
      </div>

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
