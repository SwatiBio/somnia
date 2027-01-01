import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarPlus, Info, TriangleAlert } from 'lucide-react';
import type { PlanOption, PlannerIntent, PlannerMode, PlannerResult } from '../../domain/planner';
import { planSleep } from '../../domain/planner';
import { formatClock, formatDateLabel, formatDuration, wrapClock } from '../../domain/time';
import { buildOptionIcs } from '../../data/ics';
import { downloadText } from '../../data/exportIos';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import {
  Badge,
  Button,
  Callout,
  Card,
  Field,
  INPUT_CLASSES,
  SegmentedControl,
  cx,
} from '../../ui/components/ui';
import { parseTimeText } from '../../ui/timeInput';
import { PageTour, PLANNER_TOUR_STEPS } from '../../ui/components/PageTour';

function round15(min: number): number {
  return wrapClock(Math.round(min / 15) * 15);
}

function parseClockParam(value: string | null): number | null {
  if (!value) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

function clockToParam(clockMin: number): string {
  const h = Math.floor(wrapClock(clockMin) / 60) % 24;
  const m = Math.round(clockMin) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function Planner() {
  const { profile } = useSomnia();
  const now = useNow(30_000);
  const [searchParams, setSearchParams] = useSearchParams();

  const tz = profile?.timezone ?? 'UTC';
  const fmt: '12h' | '24h' = profile?.timeFormat ?? '12h';
  const nowClock = useMemo(() => {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const h = Number(p.find((x) => x.type === 'hour')?.value ?? 0);
    const m = Number(p.find((x) => x.type === 'minute')?.value ?? 0);
    return h * 60 + m;
  }, [now, tz]);

  const initialMode: PlannerMode = searchParams.get('mode') === 'wakeAt' ? 'wakeAt' : 'sleepAt';
  const initialClock = parseClockParam(searchParams.get('t')) ?? round15(nowClock + 60);
  const intentParam = searchParams.get('intent');
  const initialIntent: PlannerIntent =
    intentParam === 'nap' || intentParam === 'main' || intentParam === 'auto' ? intentParam : 'auto';

  const [mode, setMode] = useState<PlannerMode>(initialMode);
  const [intent, setIntent] = useState<PlannerIntent>(initialIntent);
  const [timeText, setTimeText] = useState(() => formatClock(initialClock, fmt));
  const [touched, setTouched] = useState(false);

  const parsed = useMemo(() => parseTimeText(timeText, fmt), [timeText, fmt]);

  function syncUrl(nextMode: PlannerMode, clockMin: number | null, nextIntent: PlannerIntent) {
    const params: Record<string, string> = { mode: nextMode };
    if (clockMin != null) params.t = clockToParam(clockMin);
    if (nextMode === 'sleepAt') params.intent = nextIntent;
    setSearchParams(params, { replace: true });
  }

  useEffect(() => {
    // Initialise the URL so refresh/back keeps the result.
    if (!searchParams.get('t')) syncUrl(mode, initialClock, intent);
    // Runs once on mount so refresh/back keeps the result.
  }, []);

  if (!profile) return <p className="text-ink-muted">Loading the planner…</p>;

  const result: PlannerResult | null = parsed.ok
    ? planSleep({
        mode,
        clockMin: parsed.clockMin,
        intent: mode === 'wakeAt' ? 'auto' : intent,
        profile,
        now,
      })
    : null;

  function changeMode(next: PlannerMode) {
    setMode(next);
    syncUrl(next, parsed.ok ? parsed.clockMin : null, intent);
  }

  function changeIntent(next: PlannerIntent) {
    setIntent(next);
    syncUrl(mode, parsed.ok ? parsed.clockMin : null, next);
  }

  function changeTime(value: string) {
    setTimeText(value);
    setTouched(true);
    const p = parseTimeText(value, fmt);
    if (p.ok) syncUrl(mode, p.clockMin, intent);
  }

  function quickTime(clockMin: number) {
    const c = wrapClock(clockMin);
    setTimeText(formatClock(c, fmt));
    setTouched(false);
    syncUrl(mode, c, intent);
  }

  function addOptionToCalendar(option: PlanOption) {
    const ics = buildOptionIcs({
      profile: profile!,
      lightsOut: new Date(option.lightsOut),
      wake: new Date(option.wake),
      kind: option.kind === 'nap' ? 'nap' : 'night',
      title: option.kind === 'nap' ? 'Somnia nap' : 'Somnia sleep',
      now,
    });
    downloadText(`somnia-${option.id}.ics`, ics, 'text/calendar');
  }

  const primary = result?.options[0] ?? null;
  const alternates = result?.options.slice(1) ?? [];
  const primaryLabel =
    mode === 'wakeAt'
      ? 'Recommended lights out'
      : result?.intent === 'nap'
        ? 'Recommended nap'
        : 'Recommended wake time';
  const primaryBigClock = primary ? (mode === 'wakeAt' ? primary.lightsOutClockMin : primary.wakeClockMin) : 0;

  function optionDateLabel(option: PlanOption): string {
    const at = mode === 'wakeAt' ? new Date(option.lightsOut) : new Date(option.wake);
    const label = formatDateLabel(at, tz, now);
    return label;
  }

  return (
    <div className="mx-auto max-w-[820px] space-y-6">
      <PageTour pageKey="planner" steps={PLANNER_TOUR_STEPS} />
      <header>
        <h1 className="font-display text-[26px] leading-tight text-ink lg:text-[32px]">Sleep planner</h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">
          Tell me when you want to sleep, or when you need to wake up.
        </p>
      </header>

      <Card className="space-y-4">
        <SegmentedControl
          ariaLabel="Planner mode"
          value={mode}
          onChange={changeMode}
          options={[
            { value: 'sleepAt', label: 'Sleep at' },
            { value: 'wakeAt', label: 'Wake at' },
          ]}
        />

        <Field
          label={mode === 'sleepAt' ? 'I want to sleep at' : 'I need to wake at'}
          htmlFor="planner-time"
          error={touched && !parsed.ok ? parsed.error : null}
          helper={result ? <span>{result.resolved.dateLabel}</span> : undefined}
        >
          <div className="flex flex-wrap gap-2">
            <input
              id="planner-time"
              type="text"
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              value={timeText}
              onChange={(e) => changeTime(e.target.value)}
              onBlur={() => setTouched(true)}
              placeholder={fmt === '12h' ? '3:00 pm' : '15:00'}
              className={cx(INPUT_CLASSES, 'min-w-[140px] flex-1 text-lg font-medium')}
            />
            <Button variant="secondary" onClick={() => quickTime(nowClock)}>
              Now
            </Button>
            {mode === 'sleepAt' && (
              <Button variant="secondary" onClick={() => quickTime(nowClock + 60)}>
                In 1 hour
              </Button>
            )}
          </div>
        </Field>

        {result?.resolved.dstNote && (
          <Callout tone="info" icon={<Info size={16} aria-hidden="true" />}>
            <p className="text-sm">{result.resolved.dstNote}</p>
          </Callout>
        )}

        {mode === 'sleepAt' && (
          <div>
            <SegmentedControl
              ariaLabel="Sleep intent"
              value={intent}
              onChange={changeIntent}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'nap', label: 'Nap' },
                { value: 'main', label: 'Main sleep' },
              ]}
            />
            {result && (
              <p className="mt-1.5 text-sm text-ink-muted">
                {result.autoResolved
                  ? `Auto: this is ${result.intent === 'nap' ? 'a nap time' : 'your main sleep window'} for you.`
                  : 'You chose this intent.'}
              </p>
            )}
          </div>
        )}
      </Card>

      {parsed.ok && result && primary && (
        <div aria-live="polite" className="space-y-4">
          {/* Primary result */}
          <Card className="reveal border-primary/40">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{primaryLabel}</p>
            <p className="mt-1 font-mono text-[40px] font-semibold leading-none text-ink sm:text-[44px]">
              {formatClock(primaryBigClock, fmt)}
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              {optionDateLabel(primary)} · {primary.title}
            </p>
            <p className="mt-2 text-[15px] text-ink">
              {mode === 'wakeAt'
                ? `Lights out at ${formatClock(primary.lightsOutClockMin, fmt)}. ${formatDuration(primary.timeInBedMin)} in bed, about ${formatDuration(primary.asleepMin)} asleep.`
                : `Lights out ${formatClock(primary.lightsOutClockMin, fmt)}, alarm ${formatClock(primary.wakeClockMin, fmt)}. ${formatDuration(primary.timeInBedMin)} in bed, about ${formatDuration(primary.asleepMin)} asleep.`}
            </p>
            <p className="mt-2 text-[15px] text-ink-muted">{primary.reason}</p>
            {primary.note && <p className="mt-1 text-sm text-ink-muted">{primary.note}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone={primary.remHint === 'unlikely' ? 'neutral' : 'info'}>{primary.remLabel}</Badge>
              <Button size="sm" variant="secondary" onClick={() => addOptionToCalendar(primary)}>
                <CalendarPlus size={16} aria-hidden="true" />
                Add to calendar
              </Button>
            </div>
          </Card>

          {/* Caveats */}
          {result.caveats.map((c) => (
            <Callout key={c.code} tone="warning" icon={<TriangleAlert size={16} aria-hidden="true" />}>
              <p className="text-sm">{c.message}</p>
            </Callout>
          ))}

          {/* Other options, hidden by default to keep the screen calm */}
          {(alternates.length > 0 || result.daytimeMain) && (
            <Card>
              <details>
                <summary className="cursor-pointer list-none text-[15px] font-semibold text-ink">
                  Show other options
                </summary>
                {alternates.length > 0 && (
                  <ul className="mt-3 space-y-3">
                    {alternates.map((option) => {
                      const big = mode === 'wakeAt' ? option.lightsOutClockMin : option.wakeClockMin;
                      return (
                        <li key={option.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-[15px] font-semibold text-ink">
                              {option.title}
                              <span className="ml-2 font-mono text-[20px] font-semibold">{formatClock(big, fmt)}</span>
                            </p>
                            <Badge tone={option.remHint === 'unlikely' ? 'neutral' : 'info'}>{option.remLabel}</Badge>
                          </div>
                          <p className="mt-1 text-sm text-ink-muted">
                            {optionDateLabel(option)} · Lights out {formatClock(option.lightsOutClockMin, fmt)} ·{' '}
                            {formatDuration(option.timeInBedMin)} in bed
                          </p>
                          <p className="mt-1 text-sm text-ink-muted">{option.reason}</p>
                          <Button size="sm" variant="ghost" className="mt-1" onClick={() => addOptionToCalendar(option)}>
                            <CalendarPlus size={16} aria-hidden="true" />
                            Add to calendar
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {result.daytimeMain && (
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="text-[15px] font-semibold text-ink">
                      Need a full night starting at {formatClock(parsed.clockMin, fmt)}?
                    </p>
                    <p className="mt-1.5 text-sm text-warning">{result.daytimeMain.caveat}</p>
                    <ul className="mt-2 space-y-1.5">
                      {result.daytimeMain.wakeOptions.map((option) => (
                        <li key={option.id} className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink">
                          <span className="font-mono text-[16px] font-semibold">{formatClock(option.wakeClockMin, fmt)}</span>
                          <span className="text-ink-muted">
                            {formatDateLabel(new Date(option.wake), tz, now)} · {option.cycles} cycles ·{' '}
                            {formatDuration(option.timeInBedMin)} in bed
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm text-ink-muted">
                  {result.notes.map((note) => (
                    <li key={note}>· {note}</li>
                  ))}
                </ul>
              </details>
            </Card>
          )}
        </div>
      )}

      <Card>
        <details>
          <summary className="cursor-pointer list-none text-[15px] font-semibold text-ink">
            How we calculate this
          </summary>
          <div className="mt-2 space-y-2 text-sm text-ink-muted">
            <p>
              Somnia uses a 90-minute sleep cycle and your {profile.sleepLatencyMin}-minute fall-asleep estimate. A
              quick reset is 20 minutes from lights out. A full-cycle nap is your fall-asleep time plus 90 minutes. Main
              sleep options are 4, 5, or 6 cycles.
            </p>
            <p>
              REM is most likely in the final third of a full cycle, and more likely across a full night. A 20-minute
              nap rarely reaches REM. These are estimates; individual nights vary.
            </p>
            <p>
              Auto treats a time inside your night window ({formatClock(wrapClock(profile.targetBedtimeMin - 90), fmt)} to{' '}
              {formatClock(wrapClock(profile.wakeAnchorMin + 60), fmt)}) as main sleep and other times as naps. You can
              override it.
            </p>
          </div>
        </details>
      </Card>

    </div>
  );
}
