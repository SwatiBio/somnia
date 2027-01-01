import { useEffect, useState } from 'react';
import type { SleepKind, SleepLog, TimeFormat, Tz } from '../../domain/types';
import { addLocalDays, formatClock, instantAtLocal, localClockMin, localDateOf } from '../../domain/time';
import { createSleepLog, deleteSleepLog, updateSleepLog } from '../../data/actions';
import { useNow } from '../../hooks/useNow';
import {
  Button,
  Callout,
  Field,
  INPUT_CLASSES,
  SegmentedControl,
  Sheet,
  cx,
} from '../../ui/components/ui';
import { useToast } from '../../ui/components/Toast';

const QUALITY_LABELS: Record<number, string> = {
  1: 'Very poor',
  2: 'Poor',
  3: 'Okay',
  4: 'Good',
  5: 'Very good',
};

function hmFromClock(clockMin: number): string {
  const h = Math.floor(clockMin / 60) % 24;
  const m = clockMin % 60;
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

export interface SleepLogSheetProps {
  open: boolean;
  onClose: () => void;
  timezone: Tz;
  timeFormat: TimeFormat;
  /** Wake date used to resolve start/wake times (defaults to today). */
  referenceDate?: string;
  initial?: { kind?: SleepKind; sleepStart?: Date; wakeTime?: Date };
  existing?: SleepLog | null;
  onSaved?: (log: SleepLog) => void;
}

export function SleepLogSheet({
  open,
  onClose,
  timezone,
  timeFormat,
  referenceDate,
  initial,
  existing,
  onSaved,
}: SleepLogSheetProps) {
  const now = useNow(30_000);
  const { showToast } = useToast();

  const [kind, setKind] = useState<SleepKind>('night');
  const [startHM, setStartHM] = useState('23:00');
  const [wakeHM, setWakeHM] = useState('07:00');
  const [quality, setQuality] = useState<number | null>(null);
  const [awakenings, setAwakenings] = useState(0);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmLong, setConfirmLong] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const tz = timezone;
    if (existing) {
      setKind(existing.kind);
      setStartHM(hmFromClock(localClockMin(new Date(existing.sleepStart), tz)));
      setWakeHM(hmFromClock(localClockMin(new Date(existing.wakeTime), tz)));
      setQuality(existing.quality);
      setAwakenings(existing.awakenings ?? 0);
      setNote(existing.note ?? '');
    } else {
      setKind(initial?.kind ?? 'night');
      if (initial?.sleepStart) setStartHM(hmFromClock(localClockMin(initial.sleepStart, tz)));
      else setStartHM(kind === 'nap' ? '14:00' : '23:00');
      if (initial?.wakeTime) setWakeHM(hmFromClock(localClockMin(initial.wakeTime, tz)));
      else setWakeHM(kind === 'nap' ? '14:20' : '07:00');
      setQuality(null);
      setAwakenings(0);
      setNote('');
    }
    setError(null);
    setConfirmLong(false);
    setSaving(false);
    // Reset the form only when the sheet opens or switches to another log.
  }, [open, existing?.id]);

  const refDate = referenceDate ?? existing?.localDate ?? localDateOf(anteNow(initial, now), timezone);

  async function handleSave() {
    const startMin = parseHM(startHM);
    const wakeMin = parseHM(wakeHM);
    if (startMin == null || wakeMin == null) {
      setError('Add a start time and a wake time.');
      return;
    }
    // Resolve dates: if start clock >= wake clock, sleep starts the previous day.
    const startDate = startMin >= wakeMin ? addLocalDays(refDate, -1) : refDate;
    const startAt = instantAtLocal(startDate, startMin, timezone);
    const wakeAt = instantAtLocal(refDate, wakeMin, timezone);
    if (wakeAt.getTime() <= startAt.getTime()) {
      setError('Wake time needs to be after the time you fell asleep.');
      return;
    }
    const durationH = (wakeAt.getTime() - startAt.getTime()) / 3_600_000;
    if (durationH > 16 && !confirmLong) {
      setConfirmLong(true);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const stamp = new Date();
      const cleanNote = note.trim() ? note.trim().slice(0, 140) : null;
      const q = (quality as 1 | 2 | 3 | 4 | 5 | null) ?? null;
      let saved: SleepLog;
      if (existing) {
        saved = await updateSleepLog(
          existing,
          { kind, sleepStart: startAt.toISOString(), wakeTime: wakeAt.toISOString(), quality: q, awakenings, note: cleanNote },
          stamp,
        );
      } else {
        saved = await createSleepLog(
          { kind, sleepStart: startAt, wakeTime: wakeAt, timezone, quality: q, awakenings, note: cleanNote },
          stamp,
        );
      }
      showToast({ message: existing ? 'Sleep log updated.' : 'Sleep saved on this device.' });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'StorageError'
          ? "Couldn't save to this device. Check that this browser has free storage space, then try again."
          : "Couldn't save this log. Try again.",
      );
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!existing) return;
    try {
      await deleteSleepLog(existing, new Date());
      showToast({ message: 'Sleep log deleted.' });
      onSaved?.(existing);
      onClose();
    } catch {
      setError("Couldn't delete this log. Try again.");
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={existing ? 'Edit sleep log' : 'Add a sleep or nap'}
      footer={
        <div className="flex gap-2">
          {existing && (
            <Button variant="danger-outline" onClick={handleDelete}>
              Delete
            </Button>
          )}
          <Button full loading={saving} onClick={handleSave}>
            {confirmLong ? 'Save anyway' : 'Save'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Kind">
          <SegmentedControl
            ariaLabel="Sleep kind"
            value={kind}
            onChange={(v) => setKind(v)}
            options={[
              { value: 'night', label: 'Night' },
              { value: 'nap', label: 'Nap' },
            ]}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fell asleep" htmlFor="log-start">
            <input
              id="log-start"
              type="time"
              value={startHM}
              onChange={(e) => setStartHM(e.target.value)}
              className={INPUT_CLASSES}
            />
          </Field>
          <Field label="Woke up" htmlFor="log-wake">
            <input
              id="log-wake"
              type="time"
              value={wakeHM}
              onChange={(e) => setWakeHM(e.target.value)}
              className={INPUT_CLASSES}
            />
          </Field>
        </div>
        <p className="text-sm text-ink-muted">
          Waking date: {refDate}. If the start time is later on the clock than the wake time, sleep starts the day
          before.
        </p>

        <Field label="Quality (optional)">
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 4, 5].map((q) => (
              <button
                key={q}
                type="button"
                aria-label={`Quality ${q}: ${QUALITY_LABELS[q]}`}
                aria-pressed={quality === q}
                onClick={() => setQuality(quality === q ? null : q)}
                className={cx(
                  'size-11 rounded-full border text-sm font-semibold transition-colors duration-150',
                  quality === q
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-surface text-ink-muted hover:bg-surface-2 hover:text-ink',
                )}
              >
                {q}
              </button>
            ))}
            <span className="text-sm text-ink-muted">{quality ? QUALITY_LABELS[quality] : 'Not set'}</span>
          </div>
        </Field>

        <Field label="Awakenings" helper="How many times did you wake during the night?">
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Decrease awakenings"
              onClick={() => setAwakenings((n) => Math.max(0, n - 1))}
            >
              -
            </Button>
            <span className="w-8 text-center text-lg font-semibold tabular" aria-live="polite">
              {awakenings}
            </span>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Increase awakenings"
              onClick={() => setAwakenings((n) => Math.min(30, n + 1))}
            >
              +
            </Button>
          </div>
        </Field>

        <Field label="Note (optional)" htmlFor="log-note" helper={`${note.length}/140`}>
          <textarea
            id="log-note"
            rows={2}
            maxLength={140}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={cx(INPUT_CLASSES, 'py-2')}
            placeholder="Late coffee, travel, stressful day"
          />
        </Field>

        {confirmLong && (
          <Callout tone="warning" title="Is that right?">
            That sleep is over 16 hours long. Tap Save anyway to confirm.
          </Callout>
        )}
        {error && (
          <Callout tone="danger">
            <p className="text-sm">{error}</p>
          </Callout>
        )}

        <p className="text-xs text-ink-muted">
          Times show in your {timeFormat === '12h' ? '12-hour' : '24-hour'} format ({formatClock(parseHM(wakeHM) ?? 0, timeFormat)} wake).
        </p>
      </div>
    </Sheet>
  );
}

function anteNow(initial: SleepLogSheetProps['initial'], now: Date): Date {
  // If the user is adding a log in the early morning, the wake date is today; otherwise use today too.
  return initial?.wakeTime && initial.wakeTime.getTime() < now.getTime() ? initial.wakeTime : now;
}
