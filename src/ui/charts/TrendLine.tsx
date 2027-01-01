// Lightweight single-series trend line (8-week regularity/duration). No chart library.

export interface TrendPoint {
  label: string;
  value: number;
}

export function TrendLine({
  points,
  ariaLabel,
  formatValue = (v) => String(Math.round(v)),
}: {
  points: TrendPoint[];
  ariaLabel: string;
  formatValue?: (value: number) => string;
}) {
  if (points.length < 2) return null;
  const W = 320;
  const H = 96;
  const left = 10;
  const right = 46;
  const top = 14;
  const bottom = 26;
  const values = points.map((p) => p.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const pad = rawMax === rawMin ? Math.max(1, rawMax * 0.1) : (rawMax - rawMin) * 0.15;
  const min = rawMin - pad;
  const max = rawMax + pad;
  const innerW = W - left - right;
  const innerH = H - top - bottom;
  const x = (i: number) => left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v: number) => top + innerH - ((v - min) / (max - min)) * innerH;
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="block w-full">
      <line x1={left} y1={top + innerH} x2={W - right} y2={top + innerH} stroke="var(--line)" strokeWidth="1" />
      <path d={path} fill="none" stroke="var(--chart-sleep)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={`${p.label}-${i}`}>
          <circle cx={x(i)} cy={y(p.value)} r={i === points.length - 1 ? 3.5 : 2.5} fill="var(--chart-sleep)" />
          <title>{`${p.label}: ${formatValue(p.value)}`}</title>
        </g>
      ))}
      <text x={x(points.length - 1) + 7} y={y(last.value) + 4} fontSize="11" fontWeight="600" fill="var(--ink)">
        {formatValue(last.value)}
      </text>
      <text x={left} y={H - 8} fontSize="9" fill="var(--ink-muted)">
        {points[0].label}
      </text>
      <text x={W - right} y={H - 8} fontSize="9" fill="var(--ink-muted)" textAnchor="end">
        {last.label}
      </text>
    </svg>
  );
}
