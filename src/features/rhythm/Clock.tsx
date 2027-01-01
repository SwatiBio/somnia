import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import {
  CIRCADIAN_ESTIMATE_NOTE,
  circadianMarkers,
  type CircadianMarkerKey,
} from '../../domain/circadian';
import { summarizeRegularity } from '../../domain/regularity';
import { formatClock, wrapClock } from '../../domain/time';
import { useSomnia } from '../../hooks/useSomniaData';
import { useNow } from '../../hooks/useNow';
import { Card, SectionTitle, cx } from '../../ui/components/ui';
import { RhythmDial } from '../../ui/charts/RhythmDial';

const SHIFTS = [
  {
    title: 'Light',
    text: 'The strongest cue. Morning light moves you earlier; bright evening light moves you later.',
    experiment: 'morning_light',
  },
  {
    title: 'Timing',
    text: 'Waking at the same time daily keeps the clock anchored. Weekend shifts of 2+ hours pull it like jet lag.',
    experiment: 'anchor_wake',
  },
  {
    title: 'Wind-down',
    text: 'A dim, screen-light evening helps melatonin rise on time.',
    experiment: 'wind_down_30',
  },
] as const;

export function Clock() {
  const { profile, logs } = useSomnia();
  const now = useNow(60_000);
  const [selected, setSelected] = useState<CircadianMarkerKey>('melatonin_rise');

  const markers = useMemo(() => (profile ? circadianMarkers(profile) : []), [profile]);
  const summary = useMemo(
    () => (profile ? summarizeRegularity({ logs, profile, now }) : null),
    [logs, profile, now],
  );

  if (!profile || !summary) return <p className="text-ink-muted">Loading your rhythm…</p>;

  const fmt = (m: number) => formatClock(m, profile.timeFormat);
  const detail = markers.find((m) => m.key === selected) ?? markers[0];
  const nightLen = wrapClock(profile.wakeAnchorMin - profile.targetBedtimeMin) || 480;
  const targetMid = wrapClock(profile.targetBedtimeMin + nightLen / 2);

  return (
    <div className="space-y-6">
      <Card>
        <RhythmDial profile={profile} logs={logs} now={now} selected={selected} onSelect={setSelected} />
        <div className="mt-3 rounded-lg bg-surface-2 p-3.5" aria-live="polite">
          <p className="font-mono text-xs uppercase tracking-wide text-ink-muted">{detail.label}</p>
          <p className="mt-1 text-[15px] text-ink">{detail.description}</p>
        </div>
      </Card>

      <section>
        <SectionTitle title="Your rhythm now" />
        <Card>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Now (7-night median)</p>
              {summary.habitual ? (
                <div className="mt-2 space-y-1.5 text-[15px]">
                  <p>
                    Sleep starts <span className="font-mono">{fmt(summary.habitual.sleepStartMedianMin)}</span>
                  </p>
                  <p>
                    Wake <span className="font-mono">{fmt(summary.habitual.wakeMedianMin)}</span>
                  </p>
                  <p>
                    Midpoint <span className="font-mono">{fmt(summary.habitual.midpointMeanMin)}</span>
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink-muted">Log 3 nights to see your usual timing.</p>
              )}
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Target</p>
              <div className="mt-2 space-y-1.5 text-[15px]">
                <p>
                  Bedtime <span className="font-mono">{fmt(profile.targetBedtimeMin)}</span>
                </p>
                <p>
                  Wake anchor <span className="font-mono">{fmt(profile.wakeAnchorMin)}</span>
                </p>
                <p>
                  Midpoint <span className="font-mono">{fmt(targetMid)}</span>
                </p>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle title="Your body-clock markers" />
        <div className="grid gap-2 sm:grid-cols-2">
          {markers.map((m) => {
            const active = m.key === selected;
            return (
              <button
                key={m.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSelected(m.key)}
                className={cx(
                  'rounded-lg border p-3.5 text-left transition-colors duration-150',
                  active ? 'border-primary-text bg-surface-2' : 'border-line bg-surface hover:bg-surface-2',
                )}
              >
                <p className="font-mono text-sm font-medium text-ink">
                  {fmt(m.startMin)}
                  <span className="text-ink-muted"> to {fmt(m.endMin)}</span>
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-ink">{m.label}</p>
                <p className="mt-1 text-sm text-ink-muted">
                  {m.key === 'morning_light'
                    ? 'Get daylight early. This is the window to aim for.'
                    : m.key === 'melatonin_rise'
                      ? 'Dim lights and wrap up screens before this line.'
                      : m.key === 'core_temp_low'
                        ? 'Sleepiness is often strongest here.'
                        : 'Daylight and movement now reinforce alertness.'}
                </p>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-ink-muted">{CIRCADIAN_ESTIMATE_NOTE}</p>
      </section>

      <section>
        <SectionTitle title="What shifts your clock" />
        <div className="grid gap-3 sm:grid-cols-3">
          {SHIFTS.map((s) => (
            <Card key={s.title}>
              <h3 className="text-[17px] font-semibold text-ink">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-muted">{s.text}</p>
              <Link to="/plan" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-primary-text">
                Open your plan <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-4 text-sm">
        <Link to="/rhythm/consistency" className="inline-flex min-h-9 items-center gap-1 font-medium text-primary-text">
          See your consistency <ChevronRight size={16} aria-hidden="true" />
        </Link>
        <Link to="/rhythm/reports" className="inline-flex min-h-9 items-center gap-1 font-medium text-primary-text">
          Read your latest report <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
