import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CloudDownload, CloudUpload, Database, RotateCcw, Trash2 } from 'lucide-react';
import type { Profile } from '../../domain/types';
import {
  CLINICAL_COPY,
  FALLBACK_COMPANION_NAME,
  LATENCY_OPTIONS,
  SLEEP_NEED_OPTIONS,
} from '../../domain/catalog';
import { companionHeading } from '../../domain/companion';
import { formatClock, localDateOf, wrapClock } from '../../domain/time';
import { preferredCyclesForNeed, scheduleFromWakeAnchor } from '../../domain/planner';
import { buildSleepLogsCsv, buildEventsCsv, deleteAllLocalData, downloadText, welcomeUrl } from '../../data/exportIos';
import { buildScheduleIcs } from '../../data/ics';
import { updateProfile } from '../../data/actions';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import {
  Button,
  Callout,
  Card,
  Field,
  INPUT_CLASSES,
  SegmentedControl,
  Sheet,
  cx,
} from '../../ui/components/ui';
import { useToast } from '../../ui/components/Toast';
import { CloudCompanion } from '../../ui/companion/CloudCompanion';
import { BackupImportDialog } from '../shared/BackupImport';
import { exportBackupToFile } from '../shared/backupActions';

function hm(clockMin: number): string {
  const h = Math.floor(clockMin / 60) % 24;
  const m = Math.round(clockMin % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseHM(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function Chip({ selected, children, onClick }: { selected: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors duration-150',
        selected
          ? 'border-primary bg-primary font-semibold text-on-primary'
          : 'border-line bg-surface text-ink hover:bg-surface-2',
      )}
    >
      {children}
    </button>
  );
}

export function You() {
  const { profile, logs, events, meta, store } = useSomnia();
  const now = useNow(60_000);
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [companionName, setCompanionName] = useState(profile?.companionName ?? '');
  const [anchorText, setAnchorText] = useState(hm(profile?.wakeAnchorMin ?? 420));
  const [latency, setLatency] = useState<number>(profile?.sleepLatencyMin ?? 15);
  const [needHours, setNeedHours] = useState<number>((profile?.sleepNeedMin ?? 480) / 60);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const updatedAt = profile?.updatedAt;
  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName ?? '');
    setCompanionName(profile.companionName ?? '');
    setAnchorText(hm(profile.wakeAnchorMin));
    setLatency(profile.sleepLatencyMin);
    setNeedHours(profile.sleepNeedMin / 60);
    // Sync the form when the saved profile changes.
  }, [updatedAt]);

  const schedulePreview = useMemo(() => {
    const anchor = parseHM(anchorText) ?? profile?.wakeAnchorMin ?? 420;
    const cycles = preferredCyclesForNeed(Math.round(needHours * 60));
    return { anchor, cycles, ...scheduleFromWakeAnchor(anchor, latency, cycles) };
  }, [anchorText, latency, needHours, profile?.wakeAnchorMin]);

  if (!profile) return <p className="text-ink-muted">Loading settings…</p>;

  const tz = profile.timezone;
  const today = localDateOf(now, tz);
  const fmt = (m: number) => formatClock(m, profile.timeFormat);
  const scheduleDirty =
    schedulePreview.anchor !== profile.wakeAnchorMin ||
    latency !== profile.sleepLatencyMin ||
    Math.round(needHours * 60) !== profile.sleepNeedMin;
  const previewName = companionName.trim() || FALLBACK_COMPANION_NAME;
  const nameDirty = (profile.companionName ?? '') !== companionName.trim() || (profile.displayName ?? '') !== displayName.trim();

  async function saveNames() {
    await updateProfile(
      profile!,
      {
        displayName: displayName.trim() ? displayName.trim().slice(0, 60) : null,
        companionName: companionName.trim() ? companionName.trim().slice(0, 24) : null,
      },
      new Date(),
      store,
    );
    showToast({ message: 'Profile saved.' });
  }

  async function saveSchedule() {
    const anchor = parseHM(anchorText);
    if (anchor == null) {
      showToast({ message: 'Add a wake anchor time.' });
      return;
    }
    const cycles = preferredCyclesForNeed(Math.round(needHours * 60));
    const { targetBedtimeMin } = scheduleFromWakeAnchor(anchor, latency, cycles);
    await updateProfile(
      profile!,
      {
        wakeAnchorMin: anchor,
        sleepLatencyMin: latency as Profile['sleepLatencyMin'],
        sleepNeedMin: Math.round(needHours * 60),
        preferredCycles: cycles,
        targetBedtimeMin,
      },
      new Date(),
      store,
    );
    showToast({ message: 'Schedule saved. Your plan updated.' });
  }

  async function handleExportBackup() {
    const ok = await exportBackupToFile(store, now);
    if (ok) showToast({ message: 'Backup downloaded.' });
  }

  function handleDownloadSchedule() {
    const ics = buildScheduleIcs({ profile: profile!, startDate: today, nights: 7, now });
    downloadText('somnia-week.ics', ics, 'text/calendar');
    showToast({ message: 'Calendar file downloaded.' });
  }

  function handleExportCsv(kind: 'logs' | 'events') {
    if (kind === 'logs') {
      downloadText('somnia-sleep-logs.csv', buildSleepLogsCsv(logs, profile!.sleepLatencyMin), 'text/csv', true);
      showToast({ message: 'Sleep logs exported.' });
    } else {
      downloadText('somnia-events.csv', buildEventsCsv(events), 'text/csv', true);
      showToast({ message: 'Events exported.' });
    }
  }

  async function handleDelete() {
    if (deleteText !== 'DELETE') return;
    setDeleting(true);
    try {
      await deleteAllLocalData();
      window.location.assign(welcomeUrl());
    } catch {
      setDeleting(false);
      showToast({ message: "Couldn't delete all data. Close other Somnia tabs and try again." });
    }
  }

  const lastBackupLabel = meta.lastBackupAt
    ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(meta.lastBackupAt))
    : 'No backup yet';

  return (
    <div className="mx-auto max-w-[820px] space-y-8">
      <header>
        <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">You</h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">Profile, schedule, storage, and the fine print.</p>
      </header>

      {/* Profile */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">Profile</h2>
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name (optional)" htmlFor="you-name">
              <input
                id="you-name"
                type="text"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={INPUT_CLASSES}
                placeholder="What should Somnia call you?"
              />
            </Field>
            <Field
              label="Your cloud's name"
              htmlFor="you-companion"
              helper={`Leave blank and we'll call it ${FALLBACK_COMPANION_NAME}.`}
            >
              <input
                id="you-companion"
                type="text"
                maxLength={24}
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
                className={INPUT_CLASSES}
                placeholder={FALLBACK_COMPANION_NAME}
              />
            </Field>
          </div>

          <div className="flex items-center gap-4 rounded-lg bg-surface-2 p-3.5">
            <CloudCompanion state="calm" size={72} />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink">{companionHeading({ companionName: companionName.trim() || null })}</p>
              <p className="mt-0.5 text-sm text-ink-muted">
                {previewName === FALLBACK_COMPANION_NAME
                  ? 'Unnamed, so it stays "your cloud".'
                  : 'Your companion uses this name in headings. Its lines stay the same.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!nameDirty} onClick={saveNames}>
              Save profile
            </Button>
            <span className="text-xs text-ink-muted wrap-anywhere">Timezone: {tz} (from this device)</span>
          </div>

          <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
            <Field label="Time format">
              <SegmentedControl
                ariaLabel="Time format"
                value={profile.timeFormat}
                onChange={(v) => void updateProfile(profile, { timeFormat: v }, new Date(), store)}
                options={[
                  { value: '12h', label: '12-hour' },
                  { value: '24h', label: '24-hour' },
                ]}
              />
            </Field>
          </div>
        </Card>
      </section>

      {/* Schedule */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">Schedule</h2>
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Wake anchor" htmlFor="you-anchor">
              <input
                id="you-anchor"
                type="time"
                value={anchorText}
                onChange={(e) => setAnchorText(e.target.value)}
                className={INPUT_CLASSES}
              />
            </Field>
            <Field label="Target bedtime window" helper="Derived from your anchor, fall-asleep time, and sleep need.">
              <p className="flex min-h-11 items-center rounded-lg border border-line bg-surface-2 px-3 font-mono text-[15px] text-ink">
                {fmt(schedulePreview.targetBedtimeMin)} to {fmt(wrapClock(schedulePreview.targetBedtimeMin + 30))}
              </p>
            </Field>
          </div>

          <Field label="Time to fall asleep">
            <div className="flex flex-wrap gap-2">
              {LATENCY_OPTIONS.map((opt) => (
                <Chip key={opt.value} selected={latency === opt.minutes} onClick={() => setLatency(opt.minutes)}>
                  {opt.label}
                </Chip>
              ))}
            </div>
          </Field>

          <Field label="Sleep need" helper={schedulePreview.cycles === 6 ? '6 cycles in bed for an 8.5+ hour sleep need.' : '5 cycles in bed for a 7 to 8 hour sleep need.'}>
            <div className="flex flex-wrap gap-2">
              {SLEEP_NEED_OPTIONS.map((h) => (
                <Chip key={h} selected={needHours === h} onClick={() => setNeedHours(h)}>
                  {h} hours
                </Chip>
              ))}
            </div>
          </Field>

          {scheduleDirty && (
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={saveSchedule}>Save schedule</Button>
              <p className="text-sm text-ink-muted">
                New bed window: {fmt(schedulePreview.targetBedtimeMin)} to {fmt(wrapClock(schedulePreview.targetBedtimeMin + 30))}.
              </p>
            </div>
          )}
        </Card>
      </section>

      {/* Backup and data */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">Backup and data</h2>
        <Card className="space-y-3">
          <div className="flex items-start gap-3">
            <Database size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" />
            <div className="text-[15px]">
              <p className="text-ink">Everything is saved on this device. There is no account and nothing leaves your browser.</p>
              <p className="mt-1 text-sm text-ink-muted">
                Each device keeps its own copy. Use a backup file to move data to another phone or laptop, or to keep a
                copy safe if you clear your browser.
              </p>
            </div>
          </div>
          <p className="text-sm text-ink-muted">
            Last backup: <span className="font-medium text-ink">{lastBackupLabel}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleExportBackup}>
              <CloudDownload size={18} aria-hidden="true" />
              Export backup (JSON)
            </Button>
            <Button variant="ghost" onClick={() => setImportOpen(true)}>
              <CloudUpload size={18} aria-hidden="true" />
              Import backup
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <Button variant="ghost" size="sm" onClick={handleDownloadSchedule}>
              <CalendarDays size={16} aria-hidden="true" />
              Calendar file (.ics)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => handleExportCsv('logs')}>
              Export sleep logs (CSV)
            </Button>
            <Button variant="ghost" size="sm" onClick={() => handleExportCsv('events')}>
              Export events (CSV)
            </Button>
          </div>
          <p className="text-sm text-ink-muted">
            The calendar file covers the next 7 nights. CSV files open in spreadsheets. For a restorable backup, use
            Export backup (JSON).
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setResetOpen(true)}>
              <RotateCcw size={18} aria-hidden="true" />
              Reset app and replay onboarding
            </Button>
            <Button variant="danger-outline" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={18} aria-hidden="true" />
              Delete all data
            </Button>
          </div>
          <p className="text-sm text-ink-muted">
            Reset app clears everything on this device and returns to the start, so you can replay onboarding and the
            Planner and Rhythm tours. You can also open <span className="font-mono">/?reset=1</span> to reset.
          </p>
        </Card>
      </section>

      {/* About */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-ink">About</h2>
        <Card className="space-y-2 text-[15px]">
          <p className="text-ink">Somnia 1.0.0</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <Link to="/you/evidence" className="inline-flex min-h-9 items-center font-medium text-primary-text underline underline-offset-4">
              Evidence and references
            </Link>
            <Link to="/you/privacy" className="inline-flex min-h-9 items-center font-medium text-primary-text underline underline-offset-4">
              Privacy
            </Link>
          </p>
          <p className="text-sm text-ink-muted">{CLINICAL_COPY.aboutReviewNote}</p>
        </Card>
      </section>

      <BackupImportDialog open={importOpen} onClose={() => setImportOpen(false)} />

      <Sheet
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset app"
        footer={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              onClick={() => {
                setDeleting(true);
                void deleteAllLocalData().then(
                  () => window.location.assign(welcomeUrl()),
                  () => {
                    setDeleting(false);
                    showToast({ message: "Couldn't reset the app. Close other Somnia tabs and try again." });
                  },
                );
              }}
            >
              Reset app
            </Button>
          </div>
        }
      >
        <Callout tone="warning" title="Replay everything from the start">
          <p className="text-sm">
            This clears your logs, events, plan, settings, saved reports, and tour progress on this device, then takes
            you back to onboarding. Export a backup first if you want to keep your data.
          </p>
        </Callout>
      </Sheet>

      <Sheet
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setDeleteText('');
        }}
        title="Delete all data"
        footer={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" onClick={handleExportBackup}>
              Export backup first
            </Button>
            <Button variant="danger" disabled={deleteText !== 'DELETE'} loading={deleting} onClick={handleDelete}>
              Delete everything
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Callout tone="danger" title="This cannot be undone.">
            <p className="text-sm">
              This wipes your logs, events, plan, settings, and saved reports from this browser. There is no server copy
              to recover from.
            </p>
          </Callout>
          <Field label="Type DELETE to confirm" htmlFor="delete-confirm">
            <input
              id="delete-confirm"
              type="text"
              autoComplete="off"
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              className={INPUT_CLASSES}
              placeholder="DELETE"
            />
          </Field>
        </div>
      </Sheet>
    </div>
  );
}
