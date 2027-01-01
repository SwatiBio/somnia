import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Info,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import type { DayEventType, Pattern } from '../../domain/types';
import { EVENT_TYPES, EXPERIMENT_BY_KEY } from '../../domain/catalog';
import { detectPatterns } from '../../domain/patterns';
import { formatClock, instantAtLocal, localClockMin, localDateOf, parseISODate } from '../../domain/time';
import { buildRemPlan } from '../../domain/remPlan';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import {
  createDayEvent,
  deleteDayEvent,
  setPatternFeedback,
  startExperiment,
  updateProfile,
} from '../../data/actions';
import {
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  Field,
  INPUT_CLASSES,
  Sheet,
  cx,
} from '../../ui/components/ui';
import { useToast } from '../../ui/components/Toast';
import { CLINICAL_COPY } from '../../domain/catalog';

const SEVERITY_META = {
  flag: { label: 'Flag', tone: 'danger' as const, Icon: TriangleAlert },
  notice: { label: 'Heads up', tone: 'warning' as const, Icon: AlertTriangle },
  info: { label: 'Info', tone: 'info' as const, Icon: Info },
};

function eventLabel(type: DayEventType): string {
  return EVENT_TYPES.find((t) => t.value === type)?.label ?? type;
}

function shortDate(date: string): string {
  const { year, month, day } = parseISODate(date);
  const d = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(d);
}

export function Patterns() {
  const { profile, logs, events, experiments, checkins, feedback, store } = useSomnia();
  const now = useNow(60_000);
  const { showToast } = useToast();
  const [showOlder, setShowOlder] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [eventType, setEventType] = useState<DayEventType>('caffeine');
  const [eventTime, setEventTime] = useState('14:00');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const model = useMemo(() => {
    if (!profile) return null;
    const activeLogs = logs.filter((l) => !l.deletedAt);
    const activeEvents = events.filter((e) => !e.deletedAt);
    const patterns = detectPatterns({ logs: activeLogs, events: activeEvents, profile, now, feedback });
    const plan = buildRemPlan({ profile, logs: activeLogs, events: activeEvents, experiments, checkins, feedback, now });
    return { activeEvents, patterns, plan };
  }, [profile, logs, events, experiments, checkins, feedback, now]);

  if (!profile || !model) return <p className="text-ink-muted">Loading patterns…</p>;

  const tz = profile.timezone;
  const today = localDateOf(now, tz);
  const flagPending = profile.flags.length > 0 && !profile.flagsAcknowledgedAt;
  const { activeEvents, patterns, plan } = model;
  const visible = showOlder ? patterns : patterns.slice(0, 2);
  const activeCount = plan.active.length;
  const sortedEvents = activeEvents.slice().sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  async function handleFeedback(p: Pattern, status: 'confirmed' | 'dismissed') {
    await setPatternFeedback(p.kind, p.date, status, new Date(), store);
    showToast({
      message: status === 'confirmed' ? 'Noted. We keep that in mind.' : 'Hidden for 14 days.',
    });
  }

  async function handleAddExperiment(key: string) {
    const def = EXPERIMENT_BY_KEY[key];
    if (!def) return;
    if (activeCount >= 2) {
      showToast({ message: 'Finish or remove one active experiment first.' });
      return;
    }
    await startExperiment(def.key, new Date(), tz, store);
    showToast({ message: `Added "${def.title}" to this week's plan.` });
  }

  async function handleSaveEvent() {
    const m = /^(\d{2}):(\d{2})$/.exec(eventTime);
    if (!m) {
      setError('Add a time like 2:00 pm.');
      return;
    }
    const clockMin = Number(m[1]) * 60 + Number(m[2]);
    setSaving(true);
    setError(null);
    try {
      const occurredAt = instantAtLocal(today, clockMin, tz);
      await createDayEvent(
        { type: eventType, occurredAt, timezone: tz, amount: amount.trim() || null, note: note.trim() || null },
        new Date(),
        store,
      );
      showToast({ message: 'Event logged on this device.' });
      setSheetOpen(false);
      setAmount('');
      setNote('');
      setSaving(false);
    } catch {
      setError("Couldn't save this event. Check free storage space and try again.");
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {flagPending && (
        <Callout
          tone="warning"
          title={CLINICAL_COPY.flagTitle}
          icon={<TriangleAlert size={18} aria-hidden="true" />}
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void updateProfile(profile, { flagsAcknowledgedAt: now.toISOString() }, now, store);
                showToast({ message: "Thanks. We hope it goes well." });
              }}
            >
              {CLINICAL_COPY.flagAck}
            </Button>
          }
        >
          <p className="text-sm">{CLINICAL_COPY.flagBody}</p>
        </Callout>
      )}

      <section>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-ink">Unusual patterns</h2>
          <Button size="sm" onClick={() => setSheetOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            Log unusual event
          </Button>
        </div>

        {patterns.length === 0 ? (
          <EmptyState title="Nothing unusual stands out yet">
            We check after each new log. Add caffeine, alcohol, stress, travel, illness, or a shift to see what lines
            up with your sleep.
          </EmptyState>
        ) : (
          <div className="space-y-3">
            {visible.map((p) => {
              const meta = SEVERITY_META[p.severity];
              const { Icon } = meta;
              if (p.confirmed) {
                return (
                  <div key={p.kind} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm">
                    <Check size={16} aria-hidden="true" className="shrink-0 text-success" />
                    <span className="min-w-0 flex-1 text-ink">{p.title}</span>
                    <span className="text-ink-muted">Confirmed</span>
                  </div>
                );
              }
              const exp = p.experimentKey ? EXPERIMENT_BY_KEY[p.experimentKey] : null;
              const alreadyActive = p.experimentKey ? plan.active.some((a) => a.key === p.experimentKey) : false;
              return (
                <Card key={p.kind}>
                  <div className="flex items-start gap-3">
                    <Icon size={18} aria-hidden="true" className={cx('mt-0.5 shrink-0', meta.tone === 'danger' ? 'text-danger' : meta.tone === 'warning' ? 'text-warning' : 'text-info')} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[17px] font-semibold text-ink">{p.title}</h3>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        <span className="text-xs text-ink-muted">{shortDate(p.date)}</span>
                      </div>
                      <p className="mt-1 text-sm text-ink-muted">{p.evidence}</p>
                      <p className="mt-1.5 text-[15px] text-ink">{p.suggestion}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => handleFeedback(p, 'confirmed')}>
                          That's true
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleFeedback(p, 'dismissed')}>
                          Not for me
                        </Button>
                        {exp && !alreadyActive && (
                          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => handleAddExperiment(exp.key)}>
                            Add {exp.title} to plan
                          </Button>
                        )}
                        {alreadyActive && <span className="ml-auto text-sm text-primary-text">In your plan</span>}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        {patterns.length > 2 && (
          <button
            type="button"
            className="mt-3 min-h-9 text-sm font-medium text-primary-text underline underline-offset-4"
            aria-expanded={showOlder}
            onClick={() => setShowOlder((v) => !v)}
          >
            {showOlder ? 'Show fewer' : 'Show all patterns'}
          </button>
        )}

        <details className="mt-4 rounded-lg border border-line bg-surface p-4">
          <summary className="cursor-pointer list-none text-sm font-semibold text-ink">How we spot patterns</summary>
          <div className="mt-2 space-y-1.5 text-sm text-ink-muted">
            <p>These are simple, explainable rules. No black-box scoring. Patterns need at least 4 logged nights for deviation rules.</p>
            <p>· Short night: under 6 hours asleep. Short sleep streak: two nights in a row under 6 h 30 m.</p>
            <p>· Bedtime drift: more than 2 hours from your 7-night median. Wake drift: more than 90 minutes from your anchor.</p>
            <p>· Late caffeine: within 9 hours of bedtime. Evening alcohol: within 3 hours of bedtime.</p>
            <p>· Late nap: ends within 4 hours of target bedtime, or over 30 minutes and within 6 hours.</p>
            <p>· Weekend shift: weekend midpoint 60+ minutes from weekdays. Shift pattern: 3+ nights starting after midnight or 90+ minutes late.</p>
            <p>· Dismissed patterns stay hidden for 14 days. Confirmed patterns collapse to one line.</p>
          </div>
        </details>
      </section>

      <section>
        <h2 className="mb-2.5 text-xl font-semibold text-ink">Event journal</h2>
        {sortedEvents.length === 0 ? (
          <EmptyState title="No events logged">
            Add caffeine, alcohol, stress, travel, illness, or a shift to see what lines up with your sleep.
          </EmptyState>
        ) : (
          <ul className="overflow-hidden rounded-lg border border-line bg-surface">
            {sortedEvents.map((e, i) => (
              <li key={e.id} className={cx('flex items-start gap-3 px-4 py-3', i > 0 && 'border-t border-line')}>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-ink">
                    {eventLabel(e.type)}
                    {e.amount ? <span className="font-normal text-ink-muted"> · {e.amount}</span> : null}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-muted">
                    {shortDate(e.localDate)} · {formatClock(localClockMin(new Date(e.occurredAt), tz), profile.timeFormat)}
                    {e.note ? ` · ${e.note}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${eventLabel(e.type)} event from ${e.localDate}`}
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-2 hover:text-danger"
                  onClick={() => {
                    void deleteDayEvent(e, new Date(), store);
                    showToast({ message: 'Event removed.' });
                  }}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Log unusual event"
        footer={
          <Button full loading={saving} onClick={handleSaveEvent}>
            Save event
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="What happened?">
            <div className="flex flex-wrap gap-2">
              {EVENT_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={eventType === t.value}
                  onClick={() => setEventType(t.value)}
                  className={cx(
                    'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors duration-150',
                    eventType === t.value
                      ? 'border-primary bg-primary font-semibold text-on-primary'
                      : 'border-line bg-surface text-ink hover:bg-surface-2',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Time" htmlFor="event-time">
            <input
              id="event-time"
              type="time"
              value={eventTime}
              onChange={(e) => setEventTime(e.target.value)}
              className={INPUT_CLASSES}
            />
          </Field>
          <Field label="Amount (optional)" htmlFor="event-amount">
            <input
              id="event-amount"
              type="text"
              maxLength={40}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={INPUT_CLASSES}
              placeholder="e.g. 2 cups, 1 glass"
            />
          </Field>
          <Field label="Note (optional)" htmlFor="event-note" helper={`${note.length}/100`}>
            <textarea
              id="event-note"
              rows={2}
              maxLength={100}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={cx(INPUT_CLASSES, 'py-2')}
            />
          </Field>
          {error && (
            <Callout tone="danger">
              <p className="text-sm">{error}</p>
            </Callout>
          )}
          <p className="text-xs text-ink-muted">
            Logged on {today}. Events stay on this device.
          </p>
        </div>
      </Sheet>
    </div>
  );
}
