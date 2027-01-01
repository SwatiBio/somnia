import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatClock, formatWeekRange, localDateOf } from '../../domain/time';
import { isNightOnWindow, lastNDates, sriBandLabel, summarizeRegularity } from '../../domain/regularity';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import { Badge, Card, EmptyState, Skeleton, cx } from '../../ui/components/ui';
import { LoggingHeatStrip, type HeatCell } from '../../ui/charts/LoggingHeatStrip';
import { NightTimingChart } from '../../ui/charts/NightTimingChart';
import { TrendLine } from '../../ui/charts/TrendLine';

function DeltaChip({ delta, suffix = 'pts' }: { delta: number | null; suffix?: string }) {
  if (delta == null || delta === 0) return null;
  const positive = delta > 0;
  return (
    <span className={cx('text-sm font-medium tabular', positive ? 'text-success' : 'text-warning')}>
      {positive ? '+' : ''}
      {Math.round(delta)} {suffix} vs last week
    </span>
  );
}

export function Consistency() {
  const { profile, logs, reports } = useSomnia();
  const now = useNow(60_000);

  const model = useMemo(() => {
    if (!profile) return null;
    const active = logs.filter((l) => !l.deletedAt);
    const summary = summarizeRegularity({ logs: active, profile, now });
    const prevNow = new Date(now.getTime() - 7 * 86_400_000);
    const prev = summarizeRegularity({ logs: active, profile, now: prevNow });
    const today = localDateOf(now, profile.timezone);
    const dates28 = lastNDates(today, 28);
    const cells: HeatCell[] = dates28.map((date) => {
      const dayLogs = active.filter((l) => l.localDate === date);
      const nights = dayLogs.filter((l) => l.kind === 'night');
      return {
        date,
        logged: dayLogs.length > 0,
        onWindow: nights.some((l) => isNightOnWindow(l, profile)),
      };
    });
    const trend = reports
      .filter((r) => r.payload.regularity.score != null)
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
      .map((r) => ({
        label: formatWeekRange(r.weekStart, r.payload.weekEnd).split(' to ')[0],
        value: r.payload.regularity.score as number,
      }));
    return { active, summary, prev, cells, trend };
  }, [profile, logs, reports, now]);

  if (!profile) return <Skeleton className="h-64 w-full" />;
  if (!model) return null;
  const { active, summary, prev, cells, trend } = model;

  if (summary.nightsLogged === 0 && summary.napsLogged === 0) {
    return (
      <EmptyState
        title="Your timing picture starts here"
        action={
          <Link to="/today" className="text-sm font-medium text-primary-text underline underline-offset-4">
            Log last night
          </Link>
        }
      >
        Your timing picture appears here after a few nights. Three logged nights unlock your regularity score.
      </EmptyState>
    );
  }

  const fmt = (m: number | null) => (m == null ? '--' : formatClock(m, profile.timeFormat));
  const deltaScore = summary.regularityScore != null && prev.regularityScore != null ? summary.regularityScore - prev.regularityScore : null;
  const midnightSd = summary.midpointSdMin != null ? ` ± ${Math.round(summary.midpointSdMin)} min` : '';

  return (
    <div className="space-y-6">
      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Regularity</p>
        {summary.regularityScore != null ? (
          <>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-[40px] font-semibold leading-none text-ink">
                {summary.regularityScore}
              </span>
              <span className="text-ink-muted">/ 100</span>
              <Badge tone={summary.band === 'strong' || summary.band === 'steady' ? 'success' : 'warning'}>
                {sriBandLabel(summary.band)}
              </Badge>
              <DeltaChip delta={deltaScore} />
            </div>
            <p className="mt-2 text-[15px] text-ink-muted">
              {summary.band === 'irregular'
                ? 'Your sleep and wake times move around a lot day to day.'
                : summary.band === 'building'
                  ? 'You are asleep and awake at about the same times on some days. Keep going.'
                  : "You're asleep and awake at about the same times each day."}
            </p>
            <p className="mt-1 text-sm text-ink-muted">Sleep Regularity Index (SRI): {summary.sri?.toFixed(2)}</p>
          </>
        ) : (
          <>
            <p className="mt-2 text-[15px] text-ink-muted">
              Baseline building. Log {Math.max(0, 4 - summary.candidateDates)} more night{Math.max(0, 4 - summary.candidateDates) === 1 ? '' : 's'} to unlock your regularity score.
            </p>
            <div className="mt-3 flex gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cx('h-1.5 w-12 rounded-full', i < summary.candidateDates ? 'bg-primary' : 'bg-surface-2')} />
              ))}
            </div>
            <p className="mt-2 text-sm text-ink-muted">Baseline building: {summary.candidateDates} of 4 nights covered.</p>
          </>
        )}

        <details className="mt-4 border-t border-line pt-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-ink">How this works</summary>
          <div className="mt-2 space-y-2 text-sm text-ink-muted">
            <p>
              Regularity is the Sleep Regularity Index (SRI, Phillips et al., 2017). It compares your sleep and awake
              state at every minute across every pair of logged days, then scales the result from negative 100
              (completely irregular) to 100 (perfectly regular). We show the SRI clamped to 0 to 100.
            </p>
            <p>
              Wake-time SD is how spread out your wake times are. Sleep midpoint is the halfway point between falling
              asleep and waking. Social jetlag compares weekend and weekday midpoints. A night counts as on-window when
              you fall asleep from 15 minutes before to 30 minutes after your target bedtime and wake within 30 minutes
              of your anchor.
            </p>
            <p>Days with less than 30 minutes of sleep are skipped for SRI. DST days use local clock minutes.</p>
          </div>
        </details>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-sm text-ink-muted">Wake-time spread</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {summary.wakeSdMin != null ? `${Math.round(summary.wakeSdMin)} min` : '--'}
          </p>
          <p className="mt-1 text-sm text-ink-muted">Under 30 min is very steady.</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-sm text-ink-muted">Sleep midpoint</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {fmt(summary.midpointMeanMin)}
            <span className="text-base font-normal text-ink-muted">{midnightSd}</span>
          </p>
          <p className="mt-1 text-sm text-ink-muted">Halfway between falling asleep and waking.</p>
        </div>
        <details className="rounded-lg border border-line bg-surface p-4 sm:col-span-2">
          <summary className="cursor-pointer list-none text-sm font-semibold text-ink">More stats</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-sm text-ink-muted">Social jetlag</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {summary.socialJetlagMin != null ? `${summary.socialJetlagMin} min` : 'Not enough yet'}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {summary.socialJetlagMin != null
              ? 'Difference between weekend and weekday midpoints.'
              : 'Log at least two weekend and two weekday nights to see this.'}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-sm text-ink-muted">Nights in your window</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">
            {summary.onWindowNights} of {summary.nightsLogged}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {summary.adherencePct != null ? `${summary.adherencePct}% of logged nights.` : 'Log a night to see this.'}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-sm text-ink-muted">Logging streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">{summary.streak.logging} nights</p>
          <p className="mt-1 text-sm text-ink-muted">Consecutive days with a sleep log.</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-sm text-ink-muted">Anchor streak</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink">{summary.streak.anchor} nights</p>
          <p className="mt-1 text-sm text-ink-muted">Woke within 30 minutes of your anchor.</p>
        </div>
          </div>
        </details>
      </div>

      <Card>
        <p className="text-[17px] font-semibold text-ink">Night timing</p>
        <p className="mb-3 mt-0.5 text-sm text-ink-muted">
          The shaded band is your target window. Each row is one logged day, running 6 pm to 6 pm.
        </p>
        <NightTimingChart logs={active} profile={profile} now={now} days={14} />
      </Card>

      <Card>
        <p className="text-[17px] font-semibold text-ink">Logging calendar</p>
        <p className="mb-3 mt-0.5 text-sm text-ink-muted">Last 28 days</p>
        <LoggingHeatStrip cells={cells} />
      </Card>

      {trend.length >= 2 && (
        <Card>
          <p className="text-[17px] font-semibold text-ink">Regularity over 8 weeks</p>
          <p className="mb-2 mt-0.5 text-sm text-ink-muted">Weekly report snapshots</p>
          <TrendLine points={trend} ariaLabel={`Weekly regularity score trend from ${trend[0].value} to ${trend[trend.length - 1].value}`} />
        </Card>
      )}
      {trend.length < 2 && (
        <p className="text-sm text-ink-muted">
          Your regularity trend appears after two weekly reports. Don't forget to read your current consistency above.
        </p>
      )}
    </div>
  );
}
