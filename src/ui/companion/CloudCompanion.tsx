// Your cloud: the companion. Geometry only, no gradients, aria-hidden (the line is real text nearby).

import type { CompanionState } from '../../domain/types';

const FACE = 'var(--companion-face)';
const BODY = 'var(--companion-body)';

export function CloudCompanion({
  state,
  size = 96,
  className,
}: {
  state: CompanionState;
  size?: number;
  className?: string;
}) {
  const blinking = state === 'calm' || state === 'bright' || state === 'concerned' || state === 'thinking';
  return (
    <svg
      data-testid="companion"
      data-state={state}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 120 96"
      width={size}
      height={(size * 96) / 120}
      className={className}
    >
      <g className="companion-float">
        {/* Cloud silhouette, flat bottom */}
        <circle cx="33" cy="58" r="21" fill={BODY} />
        <circle cx="58" cy="41" r="25" fill={BODY} />
        <circle cx="85" cy="56" r="22" fill={BODY} />
        <rect x="33" y="52" width="71" height="28" rx="14" fill={BODY} />
        {/* Eyes */}
        {state === 'sleepy' && (
          <>
            <ellipse cx="49" cy="48" rx="4.5" ry="2" fill={FACE} />
            <ellipse cx="71" cy="48" rx="4.5" ry="2" fill={FACE} />
          </>
        )}
        {state === 'cheering' && (
          <>
            <path d="M43 50 Q49 42 55 50" fill="none" stroke={FACE} strokeWidth="2.6" strokeLinecap="round" />
            <path d="M65 50 Q71 42 77 50" fill="none" stroke={FACE} strokeWidth="2.6" strokeLinecap="round" />
          </>
        )}
        {state === 'concerned' && (
          <>
            <circle cx="49" cy="49" r="4" fill={FACE} />
            <circle cx="71" cy="49" r="4" fill={FACE} />
            <path d="M43 41 L55 43.5" stroke={FACE} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M77 41 L65 43.5" stroke={FACE} strokeWidth="2.2" strokeLinecap="round" />
          </>
        )}
        {state === 'thinking' && (
          <>
            <circle cx="51" cy="45" r="4" fill={FACE} />
            <circle cx="73" cy="45" r="4" fill={FACE} />
            <circle cx="52.5" cy="43.5" r="1.4" fill={BODY} />
            <circle cx="74.5" cy="43.5" r="1.4" fill={BODY} />
          </>
        )}
        {(state === 'calm' || state === 'bright') && (
          <g className={blinking ? 'companion-blink' : undefined}>
            <circle cx="49" cy="48" r={state === 'bright' ? 4.6 : 4} fill={FACE} />
            <circle cx="71" cy="48" r={state === 'bright' ? 4.6 : 4} fill={FACE} />
          </g>
        )}
        {/* Mouth */}
        {state === 'calm' && (
          <path d="M54 59 Q60 64 66 59" fill="none" stroke={FACE} strokeWidth="2.4" strokeLinecap="round" />
        )}
        {state === 'bright' && <path d="M52 57 Q60 68 68 57 Z" fill={FACE} />}
        {state === 'sleepy' && (
          <path d="M55 61 L65 61" fill="none" stroke={FACE} strokeWidth="2.4" strokeLinecap="round" />
        )}
        {state === 'cheering' && (
          <path d="M52 57 Q60 69 68 57" fill="none" stroke={FACE} strokeWidth="2.6" strokeLinecap="round" />
        )}
        {state === 'concerned' && (
          <path d="M55 62 L65 62" fill="none" stroke={FACE} strokeWidth="2.4" strokeLinecap="round" />
        )}
        {state === 'thinking' && (
          <circle cx="60" cy="62" r="2.6" fill="none" stroke={FACE} strokeWidth="2.2" />
        )}
      </g>
    </svg>
  );
}
