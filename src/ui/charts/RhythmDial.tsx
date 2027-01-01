// 24-hour circadian dial. 00:00 at top, clockwise, estimated markers relative to the user's schedule.

import { useState } from 'react';
import type { ClockMin, Profile, SleepLog } from '../../domain/types';
import { circadianMarkers, type CircadianMarkerKey } from '../../domain/circadian';
import { addLocalDays, formatClock, localClockMin, localDateOf, wrapClock } from '../../domain/time';
import { cx } from '../components/ui';

const CX = 150;
const CY = 150;

function polar(r: number, clockMin: ClockMin): [number, number] {
  const angle = (wrapClock(clockMin) / 1440) * 2 * Math.PI;
  return [CX + r * Math.sin(angle), CY - r * Math.cos(angle)];
}

function arcPathSweep(r: number, startClock: ClockMin, sweepMin: number): string {
  const sweep = Math.max(0, Math.min(1440, sweepMin));
  if (sweep <= 0) return '';
  if (sweep >= 1439.5) {
    const [x1, y1] = polar(r, startClock);
    const [x2, y2] = polar(r, startClock + 720);
    return `M ${x1} ${y1} A ${r} ${r} 0 1 1 ${x2} ${y2} A ${r} ${r} 0 1 1 ${x1} ${y1}`;
  }
  const [sx, sy] = polar(r, startClock);
  const [ex, ey] = polar(r, startClock + sweep);
  const largeArc = sweep > 720 ? 1 : 0;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${largeArc} 1 ${ex} ${ey}`;
}

export interface RhythmDialProps {
  profile: Pick<Profile, 'timezone' | 'wakeAnchorMin' | 'targetBedtimeMin' | 'timeFormat'>;
  logs: SleepLog[];
  now: Date;
  selected: CircadianMarkerKey | null;
  onSelect: (key: CircadianMarkerKey) => void;
}

export function RhythmDial({ profile, logs, now, selected, onSelect }: RhythmDialProps) {
  const [layers, setLayers] = useState({ sleep: true, clock: true, nights: true });
  const markers = circadianMarkers(profile);
  const tz = profile.timezone;

  const sleepLen = (() => {
    const raw = wrapClock(profile.wakeAnchorMin - profile.targetBedtimeMin);
    return raw === 0 ? 1440 : raw;
  })();
  const windowLen = (() => {
    const raw = wrapClock(profile.targetBedtimeMin + 30 - profile.targetBedtimeMin);
    return raw;
  })();

  const today = localDateOf(now, tz);
  const last7 = new Set<string>();
  for (let i = 0; i < 7; i++) last7.add(addLocalDays(today, -i));
  const recentLogs = logs.filter((l) => !l.deletedAt && last7.has(l.localDate));

  const layerChips: Array<{ key: keyof typeof layers; label: string }> = [
    { key: 'sleep', label: 'Sleep window' },
    { key: 'clock', label: 'Body clock' },
    { key: 'nights', label: 'Last 7 nights' },
  ];

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Dial layers">
        {layerChips.map((chip) => {
          const active = layers[chip.key];
          return (
            <button
              key={chip.key}
              type="button"
              aria-pressed={active}
              onClick={() => setLayers((prev) => ({ ...prev, [chip.key]: !prev[chip.key] }))}
              className={cx(
                'min-h-9 rounded-full border px-3 text-sm font-medium transition-colors duration-150',
                active
                  ? 'border-primary/40 bg-primary/15 text-primary-text'
                  : 'border-line bg-surface text-ink-muted hover:bg-surface-2 hover:text-ink',
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      <svg
        viewBox="0 0 300 300"
        role="group"
        aria-label="24-hour circadian dial. The marker list below repeats the same information."
        className="mx-auto block w-full max-w-[340px]"
      >
        {/* Outer ring and ticks */}
        <circle cx={CX} cy={CY} r="132" fill="none" stroke="var(--line)" strokeWidth="1" />
        {Array.from({ length: 24 }, (_, hour) => {
          const [x1, y1] = polar(hour % 6 === 0 ? 122 : 126, hour * 60);
          const [x2, y2] = polar(132, hour * 60);
          return (
            <line
              key={hour}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--line)"
              strokeWidth={hour % 6 === 0 ? 1.6 : 1}
            />
          );
        })}
        {[0, 6, 12, 18].map((hour) => {
          const [x, y] = polar(106, hour * 60);
          return (
            <text
              key={hour}
              x={x}
              y={y + 3}
              textAnchor="middle"
              fontSize="9"
              fill="var(--ink-muted)"
            >
              {hour === 0 ? '12 am' : hour === 12 ? '12 pm' : `${hour > 12 ? hour - 12 : hour} ${hour < 12 ? 'am' : 'pm'}`}
            </text>
          );
        })}

        {/* Target sleep window band */}
        {layers.sleep && (
          <path
            d={arcPathSweep(116, profile.targetBedtimeMin, sleepLen)}
            fill="none"
            stroke="var(--chart-sleep)"
            strokeOpacity="0.28"
            strokeWidth="16"
            strokeLinecap="butt"
          />
        )}
        {layers.sleep && (
          <path
            d={arcPathSweep(116, profile.targetBedtimeMin, windowLen)}
            fill="none"
            stroke="var(--chart-sleep)"
            strokeWidth="4"
            strokeLinecap="butt"
          />
        )}

        {/* Logged sleep arcs */}
        {layers.nights &&
          recentLogs.map((log) => {
            const startClock = localClockMin(new Date(log.sleepStart), tz);
            const durationMin =
              (new Date(log.wakeTime).getTime() - new Date(log.sleepStart).getTime()) / 60_000;
            if (durationMin <= 0) return null;
            return (
              <path
                key={log.id}
                d={arcPathSweep(127, startClock, Math.min(durationMin, 1440))}
                fill="none"
                stroke={log.kind === 'nap' ? 'var(--chart-nap)' : 'var(--chart-sleep)'}
                strokeWidth={log.kind === 'nap' ? 3 : 4}
                strokeOpacity="0.85"
                strokeLinecap="round"
              />
            );
          })}

        {/* Body-clock markers */}
        {layers.clock &&
          markers.map((m) => {
            const [x, y] = polar(100, m.startMin);
            const isSelected = selected === m.key;
            const color = m.tone === 'accent' ? 'var(--chart-rem)' : 'var(--chart-nap)';
            return (
              <g
                key={m.key}
                role="button"
                tabIndex={0}
                aria-label={`${m.label}, around ${formatClock(m.startMin, profile.timeFormat)}`}
                aria-pressed={isSelected}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelect(m.key)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(m.key);
                  }
                }}
              >
                <circle cx={x} cy={y} r="12" fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 6.5 : 5}
                  fill={color}
                  stroke={isSelected ? 'var(--ink)' : 'var(--surface)'}
                  strokeWidth={isSelected ? 2 : 1.5}
                />
              </g>
            );
          })}

        {/* Center labels */}
        <text x={CX} y={CY - 12} textAnchor="middle" fontSize="10" fill="var(--ink-muted)">
          Wake anchor
        </text>
        <text x={CX} y={CY + 14} textAnchor="middle" fontSize="24" fontWeight="600" fill="var(--ink)">
          {formatClock(profile.wakeAnchorMin, profile.timeFormat)}
        </text>
        <text x={CX} y={CY + 32} textAnchor="middle" fontSize="10" fill="var(--ink-muted)">
          Bed window from {formatClock(profile.targetBedtimeMin, profile.timeFormat)}
        </text>
      </svg>
    </div>
  );
}
