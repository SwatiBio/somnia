import { useEffect, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronLeft, Copy, Plus } from 'lucide-react';
import type { ReportPayload } from '../../domain/types';
import { EXPERIMENT_BY_KEY } from '../../domain/catalog';
import {
  formatClock,
  formatDuration,
  formatWeekRange,
  parseISODate,
  weekdayOf,
} from '../../domain/time';
import { sriBandLabel } from '../../domain/regularity';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import { markReportRead, startExperiment } from '../../data/actions';
import { Badge, Button, Callout, Card, EmptyState, SectionTitle, cx } from '../../ui/components/ui';
import { useToast } from '../../ui/components/Toast';
import { CloudCompanion } from '../../ui/companion/CloudCompanion';

function weekdayLetter(date: string): string {
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][weekdayOf(date)];
}

function shortDay(date: string): string {
  const { month, day } = parseISODate(date);
  return `${month}/${day}`;
}

function verdictChip(verdict: 'stuck-with-it' | 'partly' | 'not-enough-data'): { label: string; tone: 'success' | 'warning' | 'neutral' } {
  if (verdict === 'stuck-with-it') return { label: 'You stuck with it', tone: 'success' };
  if (verdict === 'partly') return { label: 'Partly', tone: 'warning' };
  return { label: 'Not enough data', tone: 'neutral' };
}

export function reportSummaryText(payload: ReportPayload, timeFormat: '12h' | '24h'): string {
  const lines: string[] = [];
  lines.push(`Somnia weekly report: ${formatWeekRange(payload.weekStart, payload.weekEnd)}`);
  lines.push(payload.companion.headline);
  lines.push(payload.companion.body);
  if (payload.duration.meanMin != null) {
    const delta = payload.duration.deltaMin != null ? ` (${payload.duration.deltaMin >= 0 ? '+' : ''}${payload.duration.deltaMin} min vs the week before)` : '';
    lines.push(`Mean sleep: ${formatDuration(payload.duration.meanMin)}${delta}`);
  }
  if (payload.regularity.score != null) {
    const delta = payload.regularity.deltaScore != null ? ` (${payload.regularity.deltaScore >= 0 ? '+' : ''}${payload.regularity.deltaScore} vs the week before)` : '';
    lines.push(`Regularity: ${payload.regularity.score} / 100, ${sriBandLabel(payload.regularity.band)}${delta}`);
  }
  lines.push(`Nights logged: ${payload.nightsLogged} of 7. On window: ${payload.nightly.filter((n) => n.onWindow).length} of ${payload.nightsLogged}`);
  if (payload.remSupport.score != null) lines.push(`REM-support score: ${payload.remSupport.score} / 100`);
  if (payload.regularity.midpointMeanMin != null) {
    lines.push(`Sleep midpoint: ${formatClock(payload.regularity.midpointMeanMin, timeFormat)}`);
  }
  if (payload.patterns[0]) lines.push(`Pattern: ${payload.patterns[0].title}. ${payload.patterns[0].evidence}`);
  if (payload.nextFocus) {
    const def = EXPERIMENT_BY_KEY[payload.nextFocus];
    if (def) lines.push(`Next week's focus: ${def.title}`);
  }
  return lines.join('\n');
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function ReportsArchive() {
  const { reports, meta, logs, profile } = useSomnia();
  const now = useNow(60_000);

  const sorted = useMemo(
    () => reports.slice().sort((a, b) => b.weekStart.localeCompare(a.weekStart)),
    [reports],
  );

  if (!profile) return null;
  const activeLogs = logs.filter((l) => !l.deletedAt);
  const recentNights = activeLogs.filter((l) => l.kind === 'night').length;

  if (sorted.length === 0) {
    const remaining = Math.max(0, 4 - recentNights);
    return (
      <EmptyState title="Your first report arrives Monday">
        Your first weekly report arrives after 4 logged nights. You have {recentNights} so far
        {remaining > 0 ? `, ${remaining} to go.` : '.'}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-3">
      {sorted.map((row) => {
        const unread = meta.lastReadReportWeek !== row.weekStart;
        const p = row.payload;
        return (
          <Link
            key={row.id}
            to={`/rhythm/reports/${row.weekStart}`}
            className="block rounded-xl border border-line bg-surface p-4 transition-colors duration-150 hover:bg-surface-2 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  {formatWeekRange(row.weekStart, p.weekEnd)}
                  {unread && (<><span aria-hidden="true" className="ml-2 inline-block size-2 rounded-full bg-primary align-middle" /><span className="sr-only">Unread</span></>)} 
                </p>
                <p className="mt-1 text-[17px] font-semibold text-ink">{p.companion.headline}</p>
                <p className="mt-1 text-sm text-ink-muted">{p.companion.body}</p>
              </div>
              <span className="shrink-0 text-right">
                <span className="block font-mono text-2xl font-semibold text-ink">
                  {p.regularity.score ?? '--'}
                </span>
                <span className="block text-xs text-ink-muted">regularity</span>
              </span>
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              {p.dataQuality === 'baseline' ? 'Baseline week' : `${p.nightsLogged} of 7 nights`} ·{' '}
              {p.duration.meanMin != null ? `mean sleep ${formatDuration(p.duration.meanMin)}` : 'no duration yet'}
            </p>
          </Link>
        );
      })}
      <p className="pt-1 text-xs text-ink-muted">
        Reports are snapshots saved on this device. Today is {shortDay(new Date().toISOString().slice(0, 10))}
        {' '}and your data stays local.
        {now && ''}
      </p>
    </div>
  );
}

export function ReportDetail() {
  const { weekStart } = useParams<{ weekStart: string }>();
  const { reports, profile, experiments, store } = useSomnia();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const now = useNow(60_000);

  const row = reports.find((r) => r.weekStart === weekStart) ?? null;

  useEffect(() => {
    if (weekStart && row && profile) {
      void markReportRead(weekStart, store);
    }
  }, [weekStart, row, profile, store]);

  if (!profile) return null;
  if (!row) {
    return (
      <div className="mx-auto max-w-[820px]">
        <EmptyState
          title="Report not found"
          action={
            <Link to="/rhythm/reports" className="text-sm font-medium text-primary-text underline underline-offset-4">
              All reports
            </Link>
          }
        >
          That weekly report isn't stored on this device.
        </EmptyState>
      </div>
    );
  }

  const p = row.payload;
  const tz = profile.timezone;
  const fmt = (m: number) => formatClock(m, profile.timeFormat);
  const onWindow = p.nightly.filter((n) => n.onWindow).length;
  const activeExpKeys = experiments.filter((e) => e.status === 'active').map((e) => e.key);
  const nextDef = p.nextFocus ? EXPERIMENT_BY_KEY[p.nextFocus] : null;
  const nextActive = p.nextFocus ? activeExpKeys.includes(p.nextFocus) : false;

  async function handleCopy() {
    const ok = await copyText(reportSummaryText(p, profile!.timeFormat));
    showToast({ message: ok ? 'Summary copied.' : "Couldn't copy the summary. Try selecting the text instead." });
  }

  async function handleAddFocus() {
    if (!p.nextFocus) return;
    if (experiments.filter((e) => e.status === 'active').length >= 2) {
      showToast({ message: 'Finish or remove one active experiment first.' });
      return;
    }
    await startExperiment(p.nextFocus, new Date(), tz, store);
    showToast({ message: 'Added to this week’s plan.' });
  }

  return (
    <div className="mx-auto max-w-[860px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/rhythm/reports"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text"
        >
          <ChevronLeft size={18} aria-hidden="true" />
          All reports
        </Link>
        <Button size="sm" variant="secondary" onClick={handleCopy}>
          <Copy size={16} aria-hidden="true" />
          Copy summary
        </Button>
      </div>

      <header className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <CloudCompanion state={p.companion.state} size={140} />
        <div>
          <p className="font-mono text-xs uppercase tracking-wide text-ink-muted">
            Weekly report · {formatWeekRange(p.weekStart, p.weekEnd)}
          </p>
          <h1 className="mt-1 font-display text-[26px] leading-tight text-ink lg:text-[32px]">
            {p.companion.headline}
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-muted">{p.companion.body}</p>
          {p.dataQuality !== 'good' && (
            <p className="mt-2">
              <Badge tone="warning">
                {p.dataQuality === 'partial'
                  ? `${p.nightsLogged} of 7 nights logged. Treat numbers as a sketch.`
                  : 'Baseline week: not enough nights for full metrics.'}
              </Badge>
            </p>
          )}
        </div>
      </header>

      {p.dataQuality !== 'baseline' ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-sm text-ink-muted">Mean sleep duration</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink">
                {p.duration.meanMin != null ? formatDuration(p.duration.meanMin) : '--'}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {p.duration.nights7hPlus} of {p.nightsLogged} nights at 7 h or more
                {p.duration.deltaMin != null
                  ? ` · ${p.duration.deltaMin >= 0 ? '+' : ''}${p.duration.deltaMin} min vs last week`
                  : ''}
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-sm text-ink-muted">Regularity</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink">
                {p.regularity.score != null ? `${p.regularity.score} / 100` : '--'}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {sriBandLabel(p.regularity.band)}
                {p.regularity.deltaScore != null
                  ? ` · ${p.regularity.deltaScore >= 0 ? '+' : ''}${p.regularity.deltaScore} vs last week`
                  : ''}
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-sm text-ink-muted">Nights in window</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink">
                {onWindow} of {p.nightsLogged}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {p.regularity.midpointMeanMin != null ? `Midpoint ${fmt(p.regularity.midpointMeanMin)}` : 'Midpoint not available'}
              </p>
            </div>
          </div>

          <Card>
            <SectionTitle title="Sleep duration" />
            <div className="flex items-end gap-2" role="img" aria-label={`Nightly asleep time for ${formatWeekRange(p.weekStart, p.weekEnd)}: ${p.nightly.map((n) => (n.asleepMin != null ? `${shortDay(n.localDate)} ${formatDuration(n.asleepMin)}` : `${shortDay(n.localDate)} no log`)).join(', ')}.`}>
              {p.nightly.map((n) => {
                const pct = n.asleepMin != null ? Math.min(100, Math.max(4, (n.asleepMin / 540) * 100)) : 0;
                return (
                  <div key={n.localDate} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <div className="relative flex h-24 w-full items-end justify-center">
                      <div className="absolute inset-x-0 top-[22.2%] border-t border-dashed border-line" aria-hidden="true" />
                      {n.asleepMin != null ? (
                        <div
                          className={cx('w-full max-w-8 rounded-sm', n.onWindow ? 'bg-chart-sleep' : 'bg-chart-sleep/55')}
                          style={{ height: `${pct}%` }}
                          title={`${shortDay(n.localDate)}: ${formatDuration(n.asleepMin)}`}
                        />
                      ) : (
                        <div className="h-1 w-full max-w-8 rounded-sm bg-surface-2" />
                      )}
                    </div>
                    <span className="text-[11px] text-ink-muted" aria-hidden="true">
                      {weekdayLetter(n.localDate)} {parseISODate(n.localDate).day}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Bars are scaled to 9 hours (top). The dashed line is 7 hours. Lighter bars are nights outside your window.
            </p>
          </Card>

          {p.remSupport.score != null && p.remSupport.parts && (
            <Card>
              <SectionTitle title="REM-support score" />
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-mono text-3xl font-semibold text-ink">{p.remSupport.score}</span>
                <span className="text-ink-muted">/ 100</span>
                {p.remSupport.delta != null && (
                  <span className="text-sm text-ink-muted">({p.remSupport.delta >= 0 ? '+' : ''}{p.remSupport.delta} vs last week)</span>
                )}
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer list-none text-sm font-semibold text-ink">See the five parts</summary>
                <ul className="mt-2 space-y-1 text-sm text-ink-muted">
                  <li>Duration: {p.remSupport.parts.duration} / 100</li>
                  <li>Regularity: {p.remSupport.parts.regularity} / 100</li>
                  <li>Timing: {p.remSupport.parts.timing} / 100</li>
                  <li>Evening substances: {p.remSupport.parts.substances} / 100</li>
                  <li>Wind-down: {p.remSupport.parts.windDown} / 100</li>
                </ul>
              </details>
              <p className="mt-2 text-xs text-ink-muted">
                A behavioral composite, not a measurement of REM sleep.
              </p>
            </Card>
          )}
        </>
      ) : (
        <Callout tone="info" title="Building your baseline">
          <p className="text-sm">
            This week had {p.nightsLogged} night{p.nightsLogged === 1 ? '' : 's'} logged. Log 4 nights in a week to unlock
            regularity, patterns, and the REM-support score. You still get your duration and next week's focus below.
          </p>
        </Callout>
      )}

      {p.patterns.length > 0 && (
        <Card>
          <SectionTitle title="What stood out" />
          <ul className="space-y-2 text-[15px]">
            {p.patterns.map((pat) => (
              <li key={pat.kind}>
                <span className="font-semibold text-ink">{pat.title}.</span>{' '}
                <span className="text-ink-muted">{pat.evidence}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {p.experiments.length > 0 && (
        <Card>
          <SectionTitle title="Experiments" />
          <ul className="space-y-4">
            {p.experiments.map((exp) => {
              const chip = verdictChip(exp.verdict);
              return (
                <li key={exp.key}>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold text-ink">{exp.title}</p>
                    <Badge tone={chip.tone}>{chip.label}</Badge>
                    {exp.adherencePct != null && (
                      <span className="text-sm text-ink-muted">{exp.adherencePct}% of eligible days</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{exp.note}</p>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">Observations, not proof of cause.</p>
        </Card>
      )}

      {nextDef && (
        <Card>
          <SectionTitle title="Next week's focus" />
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[17px] font-semibold text-ink">{nextDef.title}</p>
            <Badge tone="warning">Grade {nextDef.grade}</Badge>
          </div>
          <p className="mt-1 text-sm text-ink-muted">{nextDef.why}</p>
          <p className="mt-2 text-[15px] text-ink">{nextDef.how(profile)}</p>
          <div className="mt-3">
            {nextActive ? (
              <p className="text-sm font-medium text-primary-text">Already in your plan</p>
            ) : (
              <Button size="sm" variant="secondary" onClick={handleAddFocus}>
                <Plus size={16} aria-hidden="true" />
                Add to my plan
              </Button>
            )}
          </div>
        </Card>
      )}

      {p.patterns.length === 0 && p.dataQuality !== 'baseline' && (
        <p className="text-sm text-ink-muted">No unusual patterns stood out this week.</p>
      )}

      <footer className="space-y-1 border-t border-line pt-4 text-xs text-ink-muted">
        <p>
          Generated from your self-reported logs on {row.generatedAt.slice(0, 10)}. This snapshot doesn't change when
          you edit logs later.
        </p>
      </footer>

      <div className="flex flex-wrap gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/rhythm/reports')}>
          <ChevronLeft size={16} aria-hidden="true" />
          All reports
        </Button>
        {nextActive && (
          <span className="inline-flex items-center gap-1 text-sm text-success">
            <Check size={16} aria-hidden="true" /> Focus set for next week
          </span>
        )}
      </div>
      {now && ''}
    </div>
  );
}
