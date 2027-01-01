import { useState } from 'react';
import { Button, Sheet } from './ui';

export interface TourStep {
  title: string;
  body: string;
}

function tourKey(pageKey: string): string {
  return `somnia.tour.${pageKey}`;
}

/** True when the page tour has not been completed or skipped yet. */
export function shouldShowTour(pageKey: string): boolean {
  try {
    return localStorage.getItem(tourKey(pageKey)) !== '1';
  } catch {
    return false;
  }
}

export function markTourSeen(pageKey: string): void {
  try {
    localStorage.setItem(tourKey(pageKey), '1');
  } catch {
    // ignore storage failures
  }
}

/** One-time, lightweight page tour. Shown the first time a page is opened; stored in localStorage. */
export function PageTour({ pageKey, steps }: { pageKey: string; steps: TourStep[] }) {
  const [open, setOpen] = useState(() => shouldShowTour(pageKey));
  const [step, setStep] = useState(0);

  if (!open) return null;
  const current = steps[step];
  const isLast = step === steps.length - 1;

  function finish() {
    markTourSeen(pageKey);
    setOpen(false);
  }

  return (
    <Sheet
      open={open}
      onClose={finish}
      title={current.title}
      footer={
        <div className="flex flex-wrap items-center gap-2">
          {!isLast && (
            <Button variant="ghost" size="sm" onClick={finish}>
              Skip
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            {step > 0 && (
              <Button variant="secondary" size="sm" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                Back
              </Button>
            )}
            <Button size="sm" onClick={() => (isLast ? finish() : setStep((s) => s + 1))}>
              {isLast ? 'Got it' : 'Next'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-[15px] leading-relaxed text-ink">{current.body}</p>
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>
            Step {step + 1} of {steps.length}
          </span>
          <span className="flex gap-1" aria-hidden="true">
            {steps.map((_, i) => (
              <span
                key={i}
                className={i === step ? 'inline-block h-1.5 w-4 rounded-full bg-primary' : 'inline-block h-1.5 w-1.5 rounded-full bg-surface-2'}
              />
            ))}
          </span>
        </div>
      </div>
    </Sheet>
  );
}

export const PLANNER_TOUR_STEPS: TourStep[] = [
  {
    title: 'Plan a nap or a full sleep',
    body: 'Type when you want to sleep, or when you need to wake. Somnia shows one recommended answer first so you do not have to compare everything.',
  },
  {
    title: 'Built around 90-minute cycles',
    body: 'A 20-minute reset takes the edge off sleepiness. One full cycle (about 1 h 45 m in bed) gives you a chance to reach REM. Main sleep uses 4 to 6 cycles.',
  },
  {
    title: 'More options stay out of the way',
    body: 'Open "Show other options" for alternative times and the daytime main-sleep line. Add any plan to your calendar with one tap.',
  },
];

export const RHYTHM_TOUR_STEPS: TourStep[] = [
  {
    title: 'This is your 24-hour clock',
    body: 'The dial shows your sleep window and estimated body-clock markers, based on your wake anchor and target bedtime.',
  },
  {
    title: 'One tab at a time',
    body: 'Progress shows your regularity and timing chart. Patterns lists unusual sleep events. Reports gives you a weekly recap. Tap any marker or row for details.',
  },
  {
    title: 'Estimates, not measurements',
    body: 'Somnia estimates these from your schedule, not from sensors. Real timing varies between people by 1 to 2 hours.',
  },
];
