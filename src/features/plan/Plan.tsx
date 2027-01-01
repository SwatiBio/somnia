import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, ChevronLeft, Plus } from 'lucide-react';
import { buildRemPlan, isAutoMeasured } from '../../domain/remPlan';
import { localDateOf } from '../../domain/time';
import { EVIDENCE_GRADE_NOTE, FOUNDATION, GRADES } from '../../domain/catalog';
import type { ExperimentDef, ExperimentKey } from '../../domain/types';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import {
  setExperimentStatus,
  startExperiment,
  toggleCheckin,
} from '../../data/actions';
import {
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  SectionTitle,
  cx,
} from '../../ui/components/ui';
import { useToast } from '../../ui/components/Toast';

const SHIFTS = [
  {
    title: 'Light',
    text: 'The strongest cue. Morning light moves you earlier; bright evening light moves you later.',
  },
  {
    title: 'Timing',
    text: 'Waking at the same time daily keeps the clock anchored. Weekend shifts of 2+ hours pull it like jet lag.',
  },
  {
    title: 'Wind-down',
    text: 'A dim, screen-light evening helps melatonin rise on time.',
  },
] as const;

const AREAS: Array<{ key: ExperimentDef['area']; label: string }> = [
  { key: 'morning', label: 'Morning' },
  { key: 'day', label: 'Day' },
  { key: 'evening', label: 'Evening' },
  { key: 'night', label: 'Night' },
];

export function Plan() {
  const { loading, profile, logs, events, experiments, checkins, feedback, reports, store, meta } = useSomnia();
  const now = useNow(60_000);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const plan = useMemo(() => {
    if (!profile) return null;
    return buildRemPlan({
      profile,
      logs,
      events,
      experiments,
      checkins,
      feedback,
      now,
    });
  }, [profile, logs, events, experiments, checkins, feedback, now]);

  if (loading || !profile || !plan) {
    return <p className="text-ink-muted">Loading your plan…</p>;
  }

  const tz = profile.timezone;
  const today = localDateOf(now, tz);
  const activeCount = plan.active.length;
  const statusOf = (key: ExperimentKey): { label: string; tone: 'primary' | 'success' | 'neutral' | 'warning' } => {
    if (plan.active.some((a) => a.key === key)) return { label: 'Active', tone: 'primary' };
    const rows = experiments.filter((e) => e.key === key).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const last = rows[0];
    if (!last) return { label: 'Suggested', tone: 'neutral' };
    if (last.status === 'done') return { label: 'Done', tone: 'success' };
    if (last.status === 'dismissed') return { label: 'Dismissed', tone: 'neutral' };
    return { label: 'Suggested', tone: 'neutral' };
  };

  async function handleStart(key: ExperimentKey) {
    if (activeCount >= 1) return;
    await startExperiment(key, new Date(), tz, store);
    showToast({ message: 'Added to this week’s plan.' });
  }

  async function handleCheckin(expId: string, done: boolean) {
    await toggleCheckin(expId, today, done, new Date(), store);
    showToast({
      message: done ? 'Check-in saved.' : 'Check-in removed.',
      actionLabel: 'Undo',
      onAction: () => void toggleCheckin(expId, today, !done, new Date(), store),
    });
  }

  async function handleRemove(expId: string) {
    const exp = experiments.find((e) => e.id === expId);
    if (!exp) return;
    await setExperimentStatus(exp, 'dismissed', new Date(), store);
    showToast({
      message: 'Removed from this week’s plan.',
      actionLabel: 'Undo',
      onAction: () => void setExperimentStatus(exp, 'active', new Date(), store),
    });
  }

  const latestReport = reports.slice().sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0] ?? null;
  const reportUnread = Boolean(latestReport && meta.lastReadReportWeek !== latestReport.weekStart);

  return (
    <div className="mx-auto max-w-[820px] space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">Your REM plan</h1>
            <Badge tone={plan.confidence === 'personalized' ? 'success' : 'neutral'}>
              {plan.confidence === 'personalized' ? 'Personalized' : 'Provisional'}
            </Badge>
          </div>
          <p className="mt-1.5 text-[15px] text-ink-muted">
            {plan.confidence === 'personalized'
              ? 'Built from your wake anchor, your recent logs, and your habits.'
              : 'Built from your onboarding answers. It becomes personalized after 7 logged nights.'}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate('/today')}>
          <ChevronLeft size={16} aria-hidden="true" />
          Return to homepage
        </Button>
      </header>

      {reportUnread && latestReport && (
        <Callout tone="info" title="Your weekly report is ready">
          <Link
            to={`/rhythm/reports/${latestReport.weekStart}`}
            className="font-medium text-primary-text underline underline-offset-4"
          >
            Read your week of {latestReport.weekStart}
          </Link>
        </Callout>
      )}

      <Card>
        <details>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-semibold text-ink">
            What supports REM
            <ChevronDown size={18} aria-hidden="true" className="text-ink-muted" />
          </summary>
          <div className="mt-3 space-y-2 text-[15px] text-ink-muted">
            <p>· Enough total sleep, usually 7 to 9 hours.</p>
            <p>· A regular sleep and wake window.</p>
            <p>· A clock that gets light in the morning and less at night, with less alcohol in the evening.</p>
            <p className="pt-1 text-sm">
              Somnia doesn't measure REM. This plan targets the behaviors linked with REM-protective sleep.{' '}
              <Link to="/you/evidence" className="font-medium text-primary-text underline underline-offset-4">
                Evidence
              </Link>
            </p>
          </div>
        </details>
      </Card>

      <section>
        <SectionTitle title="What shifts your clock" />
        <div className="grid gap-3 sm:grid-cols-3">
          {SHIFTS.map((shift) => (
            <Card key={shift.title}>
              <h3 className="text-[17px] font-semibold text-ink">{shift.title}</h3>
              <p className="mt-1 text-sm text-ink-muted">{shift.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle title="This week's focus" />
        {plan.active.length === 0 ? (
          plan.nextFocus ? (
            <Card>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[17px] font-semibold text-ink">{plan.nextFocus.title}</p>
                <Badge tone="warning">Grade {plan.nextFocus.grade}</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-muted">{plan.nextFocus.why}</p>
              <p className="mt-2 text-[15px] text-ink">{plan.nextFocus.how(profile)}</p>
              <Button className="mt-4" onClick={() => handleStart(plan.nextFocus!.key)}>
                <Plus size={18} aria-hidden="true" />
                Add to my plan
              </Button>
            </Card>
          ) : (
            <EmptyState title="Nothing active">
              Add a new experiment when you're ready. Suggestions are below.
            </EmptyState>
          )
        ) : (
          <div className="space-y-4">
            {plan.active.map((exp) => {
              const auto = isAutoMeasured(exp.key);
              const progress = exp.progress;
              return (
                <Card key={exp.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[17px] font-semibold text-ink">{exp.definition.title}</h3>
                    <Badge tone="warning">Grade {exp.definition.grade}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{exp.definition.why}</p>
                  <p className="mt-2 text-[15px] text-ink">{exp.definition.how(profile)}</p>

                  <div className="mt-3 flex gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={progress.targetDays} aria-valuenow={progress.completedDays} aria-label="Days completed this week">
                    {Array.from({ length: progress.targetDays }, (_, i) => (
                      <span
                        key={i}
                        className={cx('h-1.5 flex-1 rounded-full', i < progress.completedDays ? 'bg-primary' : 'bg-surface-2')}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-sm text-ink-muted">{progress.completedDays} of {progress.targetDays} days</p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {auto ? (
                      <p className="text-sm text-ink-muted">
                        {progress.todayDone
                          ? 'On track today from your logs.'
                          : 'Tracked automatically from your logs. No check-in needed.'}
                      </p>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant={progress.todayDone ? 'secondary' : 'primary'}
                          onClick={() => handleCheckin(exp.id, !progress.todayDone)}
                        >
                          {progress.todayDone && <Check size={16} aria-hidden="true" />}
                          {progress.todayDone ? 'Done today' : 'Done today'}
                        </Button>
                        {!progress.todayDone && (
                          <Button size="sm" variant="ghost" onClick={() => showToast({ message: 'Noted. Tomorrow is a new day.' })}>
                            Not today
                          </Button>
                        )}
                      </>
                    )}
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => handleRemove(exp.id)}>
                      Remove
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <SectionTitle title="More plans you can add" />
        <p className="text-sm text-ink-muted">
          {activeCount >= 1
            ? 'One focus at a time. Finish or remove your current focus to add another.'
            : 'Pick one to add to this week’s focus. The full library of 9 plans is below.'}
        </p>
        {plan.suggestions.length > 0 ? (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {plan.suggestions.map((def) => (
              <li key={def.key} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold text-ink">{def.title}</p>
                    <Badge tone="warning">Grade {def.grade}</Badge>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-sm text-ink-muted">{def.why}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={activeCount >= 1}
                  onClick={() => handleStart(def.key)}
                >
                  <Plus size={15} aria-hidden="true" />
                  Add to plan
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">Nothing new to suggest right now. Check the library below.</p>
        )}
      </section>

      <section>
        <Card>
          <details>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xl font-semibold text-ink">
              Recommendation library <span className="flex items-center gap-1 text-sm font-normal text-ink-muted">9 plans <ChevronDown size={16} aria-hidden="true" /></span>
            </summary>
            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-line bg-bg p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[17px] font-semibold text-ink">{FOUNDATION.title}</p>
            <Badge tone="success">Grade A · Always on</Badge>
          </div>
          <p className="mt-1 text-sm text-ink-muted">{FOUNDATION.why}</p>
          <p className="mt-1 text-sm text-ink">{FOUNDATION.how(profile)}</p>
          <p className="mt-2 text-xs text-ink-muted">
            Sources:{' '}
            <Link to="/you/evidence#ref-r1" className="text-primary-text underline underline-offset-2">
              R1
            </Link>
          </p>
              </div>

        {AREAS.map((area) => {
          const items = plan.library.filter((d) => d.area === area.key);
          if (items.length === 0) return null;
          return (
            <div key={area.key}>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">{area.label}</h3>
              <div className="overflow-hidden rounded-xl border border-line bg-surface">
                {items.map((def, index) => {
                  const status = statusOf(def.key);
                  const active = status.label === 'Active';
                  return (
                    <details
                      key={def.key}
                      className={cx('group', index > 0 && 'border-t border-line')}
                    >
                      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-4 py-3">
                        <span className="min-w-0 flex-1 text-[15px] font-medium text-ink">{def.title}</span>
                        <Badge tone="warning">Grade {def.grade}</Badge>
                        <Badge tone={status.tone}>{status.label}</Badge>
                        <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-ink-muted" />
                      </summary>
                      <div className="px-4 pb-4">
                        <p className="text-sm text-ink-muted">{def.why}</p>
                        <p className="mt-2 text-[15px] text-ink">{def.how(profile)}</p>
                        <p className="mt-2 text-xs text-ink-muted">
                          {GRADES[def.grade]}. Sources:{' '}
                          {def.sourceRefs.map((ref, i) => (
                            <span key={ref}>
                              {i > 0 && ', '}
                              <Link
                                to={`/you/evidence#ref-${ref.toLowerCase()}`}
                                className="text-primary-text underline underline-offset-2"
                              >
                                {ref}
                              </Link>
                            </span>
                          ))}
                        </p>
                        <div className="mt-3">
                          {active ? (
                            <p className="text-sm font-medium text-primary-text">In your plan</p>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={activeCount >= 1}
                                onClick={() => handleStart(def.key)}
                              >
                                Add to my plan
                              </Button>
                              {activeCount >= 1 && (
                                <p className="mt-1.5 text-sm text-ink-muted">
                                  Finish or remove your current focus first.
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
            </div>
          );
        })}
            </div>
          </details>
        </Card>
      </section>

      <footer className="space-y-2 border-t border-line pt-4 text-xs text-ink-muted">
        <p>
          Somnia uses self-reported sleep and your schedule. It doesn't measure sleep stages or diagnose conditions.{' '}
          <Link to="/you/evidence" className="text-primary-text underline underline-offset-2">
            Evidence and references
          </Link>
        </p>
        <p>{EVIDENCE_GRADE_NOTE}</p>
      </footer>
    </div>
  );
}
