import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { ChevronLeft, CloudUpload } from 'lucide-react';
import type { ClinicalFlag, OnboardingAnswers, Profile } from '../../domain/types';
import {
  AGE_BANDS,
  CLINICAL_COPY,
  GOAL_OPTIONS,
  HABIT_OPTIONS,
  LATENCY_OPTIONS,
  SLEEP_NEED_OPTIONS,
  EXPERIMENT_BY_KEY,
} from '../../domain/catalog';
import { formatClock, wrapClock } from '../../domain/time';
import { preferredCyclesForNeed, scheduleFromWakeAnchor } from '../../domain/planner';
import { rankedExperimentKeys } from '../../domain/remPlan';
import { appStore } from '../../data/db';
import { useSomnia } from '../../hooks/useSomniaData';
import { useToast } from '../../ui/components/Toast';
import { Button, Callout, Field, INPUT_CLASSES, Card, cx } from '../../ui/components/ui';
import { LoadingScreen } from '../../app/OnboardingGuard';
import { BackupImportDialog } from '../shared/BackupImport';
import { CloudCompanion } from '../../ui/companion/CloudCompanion';
import { companionPresence } from '../../domain/companion';

const DRAFT_KEY = 'somnia.onboardingDraft';
const TOTAL_STEPS = 6;

interface Draft {
  step: number;
  ageBand: OnboardingAnswers['ageBand'];
  usualBedtimeMin: number;
  usualWakeMin: number;
  freeDayWakeMin: number;
  sameWakeOnFreeDays: boolean;
  latencyChoice: OnboardingAnswers['latencyChoice'];
  sleepNeedHours: number;
  wakeAnchorMin: number;
  caffeineCups: OnboardingAnswers['caffeineCups'];
  lastCaffeineMin: number | null;
  alcoholNightsPerWeek: number;
  habits: OnboardingAnswers['habits'];
  sleepiness: OnboardingAnswers['sleepiness'];
  fellAsleepDrivingOrWorking: boolean | null;
  snoringOrGasping: OnboardingAnswers['snoringOrGasping'];
  noticedBreathingPauses: OnboardingAnswers['noticedBreathingPauses'];
  goals: OnboardingAnswers['goals'];
}

const DEFAULT_DRAFT: Draft = {
  step: 1,
  ageBand: '25-44',
  usualBedtimeMin: 23 * 60,
  usualWakeMin: 7 * 60,
  freeDayWakeMin: 8 * 60 + 30,
  sameWakeOnFreeDays: false,
  latencyChoice: '10-20',
  sleepNeedHours: 8,
  wakeAnchorMin: 7 * 60,
  caffeineCups: 1,
  lastCaffeineMin: null,
  alcoholNightsPerWeek: 0,
  habits: [],
  sleepiness: 'sometimes',
  fellAsleepDrivingOrWorking: false,
  snoringOrGasping: null,
  noticedBreathingPauses: null,
  goals: [],
};

function hm(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = Math.round(min % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseHM(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) return { ...DEFAULT_DRAFT, ...(JSON.parse(raw) as Partial<Draft>) };
  } catch {
    // ignore
  }
  return DEFAULT_DRAFT;
}

function chronotypeFrom(bed: number, wake: number): Profile['chronotype'] {
  const len = wrapClock(wake - bed) || 480;
  const mid = wrapClock(bed + len / 2);
  if (mid > 270 && mid < 720) return 'late';
  if (mid < 120 || mid > 720) return 'early';
  return 'intermediate';
}

function Chip({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors duration-150',
        selected
          ? 'border-primary bg-primary font-semibold text-on-primary'
          : 'border-line bg-surface text-ink hover:bg-surface-2',
      )}
    >
      {children}
    </button>
  );
}

export function Onboarding() {
  const { loading, profile } = useSomnia();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(() => loadDraft());
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, [draft]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const preferredCycles = preferredCyclesForNeed(Math.round(draft.sleepNeedHours * 60));
  const wakeAnchor = draft.wakeAnchorMin;
  const latency = LATENCY_OPTIONS.find((o) => o.value === draft.latencyChoice)?.minutes ?? 15;
  const schedule = scheduleFromWakeAnchor(wakeAnchor, latency, preferredCycles);

  const flags = useMemo<ClinicalFlag[]>(() => {
    const list: ClinicalFlag[] = [];
    if (draft.sleepiness === 'often') list.push('frequent_sleepiness');
    if (draft.fellAsleepDrivingOrWorking) list.push('sleepy_driving_working');
    if (draft.snoringOrGasping === 'yes' || draft.snoringOrGasping === 'unsure') list.push('snoring_gasping');
    if (draft.noticedBreathingPauses === 'yes' || draft.noticedBreathingPauses === 'unsure') list.push('breathing_pauses');
    return list;
  }, [draft.sleepiness, draft.fellAsleepDrivingOrWorking, draft.snoringOrGasping, draft.noticedBreathingPauses]);

  const draftProfile = useMemo<Profile>(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const nowIso = new Date().toISOString();
    return {
      id: 'local',
      displayName: null,
      companionName: null,
      timezone: tz,
      wakeAnchorMin: wakeAnchor,
      targetBedtimeMin: schedule.targetBedtimeMin,
      preferredCycles,
      sleepLatencyMin: latency,
      sleepNeedMin: Math.round(draft.sleepNeedHours * 60),
      chronotype: chronotypeFrom(draft.usualBedtimeMin, draft.usualWakeMin),
      timeFormat: '12h',
      temperatureUnit: 'C',
      flags,
      flagsAcknowledgedAt: null,
      onboardingAnswers: {
        usualBedtimeMin: draft.usualBedtimeMin,
        usualWakeMin: draft.usualWakeMin,
        freeDayWakeMin: draft.sameWakeOnFreeDays ? draft.usualWakeMin : draft.freeDayWakeMin,
        latencyChoice: draft.latencyChoice,
        sleepNeedMin: Math.round(draft.sleepNeedHours * 60),
        caffeineCups: draft.caffeineCups,
        lastCaffeineMin: draft.lastCaffeineMin,
        alcoholNightsPerWeek: draft.alcoholNightsPerWeek,
        habits: draft.habits.length ? draft.habits : ['none'],
        sleepiness: draft.sleepiness,
        fellAsleepDrivingOrWorking: draft.fellAsleepDrivingOrWorking,
        snoringOrGasping: draft.snoringOrGasping,
        noticedBreathingPauses: draft.noticedBreathingPauses,
        goals: draft.goals,
        ageBand: draft.ageBand,
      },
      onboardingCompletedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }, [draft, wakeAnchor, schedule.targetBedtimeMin, preferredCycles, latency, flags]);

  if (loading) return <LoadingScreen />;
  if (profile?.onboardingCompletedAt) return <Navigate to="/today" replace />;

  const firstExperimentKey = rankedExperimentKeys({
    profile: draftProfile,
    logs: [],
    events: [],
    experiments: [],
    checkins: [],
    feedback: [],
    now: new Date(),
  })[0];
  const firstExperiment = firstExperimentKey ? EXPERIMENT_BY_KEY[firstExperimentKey] : null;
  const previewCompanion = companionPresence({
    now: new Date(),
    profile: draftProfile,
    todayLog: { state: 'none' },
    hasActiveExperiments: false,
    allActiveCheckedIn: false,
    recentFlagPattern: false,
    unreadReport: false,
  });

  const canContinue = draft.step !== 2 || draft.ageBand !== 'under-18';

  async function finish() {
    setSaving(true);
    setError(null);
    try {
      const now = new Date();
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const saved: Profile = {
        ...draftProfile,
        timezone,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        onboardingCompletedAt: now.toISOString(),
      };
      await appStore.saveProfile(saved);
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      showToast({ message: 'Your plan is ready. Everything stays on this device.' });
      navigate('/today', { replace: true });
    } catch {
      setError("Couldn't save your plan to this device. Check free storage space and try again.");
      setSaving(false);
    }
  }

  function next() {
    if (draft.step < TOTAL_STEPS) {
      if (draft.step === 2 && draft.ageBand === 'under-18') return;
      set('step', draft.step + 1);
    } else {
      void finish();
    }
  }

  function back() {
    if (draft.step > 1) set('step', draft.step - 1);
  }

  const toggleHabit = (value: (typeof HABIT_OPTIONS)[number]['value']) => {
    setDraft((d) => {
      if (value === 'none') return { ...d, habits: d.habits.includes('none') ? [] : ['none'] };
      const withoutNone = d.habits.filter((h) => h !== 'none');
      return {
        ...d,
        habits: withoutNone.includes(value) ? withoutNone.filter((h) => h !== value) : [...withoutNone, value],
      };
    });
  };

  const toggleGoal = (value: (typeof GOAL_OPTIONS)[number]['value']) => {
    setDraft((d) => ({
      ...d,
      goals: d.goals.includes(value) ? d.goals.filter((g) => g !== value) : [...d.goals, value],
    }));
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-4 pt-5 sm:px-5">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          {draft.step > 1 ? (
            <Button variant="ghost" size="sm" onClick={back} aria-label="Back">
              <ChevronLeft size={18} aria-hidden="true" />
              Back
            </Button>
          ) : (
            <span className="font-display text-[22px] font-semibold leading-none">Somnia</span>
          )}
          <span className="text-sm text-ink-muted">
            Step {draft.step} of {TOTAL_STEPS}
          </span>
        </div>
        <div className="mt-3 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={draft.step} aria-label="Onboarding progress">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => (
            <span
              key={i}
              className={cx('h-1 flex-1 rounded-full', i < draft.step ? 'bg-primary' : 'bg-surface-2')}
            />
          ))}
        </div>

        <div className="flex-1 py-6">
          {draft.step === 1 && (
            <div className="reveal space-y-5">
              <span className="font-display text-[22px] font-semibold text-ink">Somnia</span>
              <h1 className="font-display text-[30px] leading-tight text-ink">Sleep in step with your body.</h1>
              <p className="text-[16px] text-ink-muted">
                Somnia helps you steady your timing, protect REM-supporting sleep, and understand your own clock.
              </p>
              <Card>
                <p className="text-[15px] text-ink">
                  A personalized plan, a sleep and nap planner, your circadian rhythm explained, and a gentle
                  companion. Everything stays on this device.
                </p>
              </Card>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-primary-text underline underline-offset-4"
              >
                <CloudUpload size={18} aria-hidden="true" />
                Import a backup file
              </button>
            </div>
          )}

          {draft.step === 2 && (
            <div className="reveal space-y-5">
              <h1 className="font-display text-[26px] leading-tight text-ink">Your sleep now</h1>
              <Field label="Age band" helper="Somnia is designed for adults 18 and over.">
                <div className="flex flex-wrap gap-2">
                  {AGE_BANDS.map((band) => (
                    <Chip key={band.value} selected={draft.ageBand === band.value} onClick={() => set('ageBand', band.value)}>
                      {band.label}
                    </Chip>
                  ))}
                </div>
              </Field>

              {draft.ageBand === 'under-18' ? (
                <Callout tone="warning" title="Somnia is for adults 18 and over.">
                  {CLINICAL_COPY.under18}
                </Callout>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Usual bedtime" htmlFor="ob-bed">
                      <input
                        id="ob-bed"
                        type="time"
                        className={INPUT_CLASSES}
                        value={hm(draft.usualBedtimeMin)}
                        onChange={(e) => set('usualBedtimeMin', parseHM(e.target.value))}
                      />
                    </Field>
                    <Field label="Usual weekday wake" htmlFor="ob-wake">
                      <input
                        id="ob-wake"
                        type="time"
                        className={INPUT_CLASSES}
                        value={hm(draft.usualWakeMin)}
                        onChange={(e) => set('usualWakeMin', parseHM(e.target.value))}
                      />
                    </Field>
                  </div>
                  <Field label="Free-day wake">
                    <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        className="size-4 accent-[color:var(--primary)]"
                        checked={draft.sameWakeOnFreeDays}
                        onChange={(e) => set('sameWakeOnFreeDays', e.target.checked)}
                      />
                      Same as weekdays
                    </label>
                    {!draft.sameWakeOnFreeDays && (
                      <input
                        aria-label="Free-day wake time"
                        type="time"
                        className={cx(INPUT_CLASSES, 'mt-1.5')}
                        value={hm(draft.freeDayWakeMin)}
                        onChange={(e) => set('freeDayWakeMin', parseHM(e.target.value))}
                      />
                    )}
                  </Field>
                  {!draft.sameWakeOnFreeDays &&
                    Math.abs(draft.freeDayWakeMin - draft.usualWakeMin) >= 60 && (
                      <Callout tone="info">
                        Your free-day wake is {Math.abs(draft.freeDayWakeMin - draft.usualWakeMin)} minutes away from
                        weekdays. A steady wake anchor can reduce that weekend shift.
                      </Callout>
                    )}
                  <Field label="How long does it usually take you to fall asleep?">
                    <div className="flex flex-wrap gap-2">
                      {LATENCY_OPTIONS.map((opt) => (
                        <Chip
                          key={opt.value}
                          selected={draft.latencyChoice === opt.value}
                          onClick={() => set('latencyChoice', opt.value)}
                        >
                          {opt.label}
                        </Chip>
                      ))}
                    </div>
                  </Field>
                  <Field label="How much sleep do you feel best with?" helper="You can change this later.">
                    <div className="flex flex-wrap gap-2">
                      {SLEEP_NEED_OPTIONS.map((hours) => (
                        <Chip
                          key={hours}
                          selected={draft.sleepNeedHours === hours}
                          onClick={() => set('sleepNeedHours', hours)}
                        >
                          {hours} hours
                        </Chip>
                      ))}
                    </div>
                  </Field>
                  <Field label="What do you want from Somnia? (optional)">
                    <div className="flex flex-wrap gap-2">
                      {GOAL_OPTIONS.map((g) => (
                        <Chip key={g.value} selected={draft.goals.includes(g.value)} onClick={() => toggleGoal(g.value)}>
                          {g.label}
                        </Chip>
                      ))}
                    </div>
                  </Field>
                </>
              )}
            </div>
          )}

          {draft.step === 3 && (
            <div className="reveal space-y-5">
              <h1 className="font-display text-[26px] leading-tight text-ink">Choose your wake anchor</h1>
              <Field
                label="Target wake time"
                htmlFor="ob-anchor"
                helper="Wake time is the anchor. Bedtime follows from it, and your clock follows from both."
              >
                <input
                  id="ob-anchor"
                  type="time"
                  className={INPUT_CLASSES}
                  value={hm(draft.wakeAnchorMin)}
                  onChange={(e) => set('wakeAnchorMin', parseHM(e.target.value))}
                />
              </Field>
              <Card>
                <p className="text-sm font-medium text-ink-muted">Your bed window</p>
                <p className="mt-1 text-2xl font-semibold tabular text-ink">
                  {formatClock(schedule.targetBedtimeMin, '12h')} to{' '}
                  {formatClock(wrapClock(schedule.targetBedtimeMin + 30), '12h')}
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  {preferredCycles} cycles in bed ({preferredCycles * 1.5} h of sleep) before a{' '}
                  {formatClock(wakeAnchor, '12h')} wake. {preferredCycles === 6 ? 'Six cycles suits your 8.5+ hour sleep need.' : 'Five cycles suits a 7 to 8 hour sleep need.'}
                </p>
              </Card>
              <div className="flex flex-wrap gap-2">
                {[7 * 60, 7 * 60 + 30, 8 * 60, 8 * 60 + 30].map((t) => (
                  <Chip key={t} selected={draft.wakeAnchorMin === t} onClick={() => set('wakeAnchorMin', t)}>
                    {formatClock(t, '12h')}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {draft.step === 4 && (
            <div className="reveal space-y-5">
              <h1 className="font-display text-[26px] leading-tight text-ink">Your habits</h1>
              <Field label="Caffeine per day">
                <div className="flex flex-wrap gap-2">
                  {([0, 1, 2, 3] as const).map((n) => (
                    <Chip key={n} selected={draft.caffeineCups === n} onClick={() => set('caffeineCups', n)}>
                      {n === 3 ? '3+' : n === 1 ? '1 cup' : `${n} cups`}
                    </Chip>
                  ))}
                </div>
              </Field>
              {draft.caffeineCups !== 0 && (
                <Field label="Last caffeine time (optional)" htmlFor="ob-caffeine">
                  <div className="flex items-center gap-2">
                    <input
                      id="ob-caffeine"
                      type="time"
                      className={INPUT_CLASSES}
                      value={draft.lastCaffeineMin == null ? '' : hm(draft.lastCaffeineMin)}
                      onChange={(e) => set('lastCaffeineMin', e.target.value ? parseHM(e.target.value) : null)}
                    />
                    {draft.lastCaffeineMin != null && (
                      <Button variant="ghost" size="sm" onClick={() => set('lastCaffeineMin', null)}>
                        Clear
                      </Button>
                    )}
                  </div>
                </Field>
              )}
              <Field label="Alcohol nights per week">
                <div className="flex flex-wrap gap-2">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <Chip key={n} selected={draft.alcoholNightsPerWeek === n} onClick={() => set('alcoholNightsPerWeek', n)}>
                      {n}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Anything else that shapes your days?">
                <div className="flex flex-wrap gap-2">
                  {HABIT_OPTIONS.map((h) => (
                    <Chip key={h.value} selected={draft.habits.includes(h.value)} onClick={() => toggleHabit(h.value)}>
                      {h.label}
                    </Chip>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {draft.step === 5 && (
            <div className="reveal space-y-5">
              <h1 className="font-display text-[26px] leading-tight text-ink">Health check</h1>
              <Field label="How sleepy are you during the day?">
                <div className="flex flex-wrap gap-2">
                  {(['rarely', 'sometimes', 'often'] as const).map((v) => (
                    <Chip key={v} selected={draft.sleepiness === v} onClick={() => set('sleepiness', v)}>
                      {v === 'rarely' ? 'Rarely' : v === 'sometimes' ? 'Sometimes' : 'Often'}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Do you ever fall asleep while driving or working?">
                <div className="flex flex-wrap gap-2">
                  <Chip selected={draft.fellAsleepDrivingOrWorking === false} onClick={() => set('fellAsleepDrivingOrWorking', false)}>
                    No
                  </Chip>
                  <Chip selected={draft.fellAsleepDrivingOrWorking === true} onClick={() => set('fellAsleepDrivingOrWorking', true)}>
                    Yes
                  </Chip>
                </div>
              </Field>
              <Field label="Loud snoring or gasping at night?">
                <div className="flex flex-wrap gap-2">
                  {(['no', 'yes', 'unsure'] as const).map((v) => (
                    <Chip key={v} selected={draft.snoringOrGasping === v} onClick={() => set('snoringOrGasping', v)}>
                      {v === 'no' ? 'No' : v === 'yes' ? 'Yes' : 'Not sure'}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="Has anyone noticed pauses in your breathing while you sleep?">
                <div className="flex flex-wrap gap-2">
                  {(['no', 'yes', 'unsure'] as const).map((v) => (
                    <Chip key={v} selected={draft.noticedBreathingPauses === v} onClick={() => set('noticedBreathingPauses', v)}>
                      {v === 'no' ? 'No' : v === 'yes' ? 'Yes' : 'Not sure'}
                    </Chip>
                  ))}
                </div>
              </Field>
              {flags.length > 0 && (
                <Callout tone="warning" title={CLINICAL_COPY.flagTitle}>
                  <p className="text-sm">{CLINICAL_COPY.flagBody}</p>
                  <p className="mt-2 text-sm text-ink-muted">
                    You can keep going. This card will stay on Today until you mark that you've talked to a clinician.
                  </p>
                </Callout>
              )}
            </div>
          )}

          {draft.step === 6 && (
            <div className="reveal space-y-5">
              <h1 className="font-display text-[26px] leading-tight text-ink">Here's your starting plan</h1>
              <Card>
                <p className="text-xs font-medium text-ink-muted">Wake anchor and bed window</p>
                <p className="mt-1 text-2xl font-semibold tabular text-ink">
                  Wake {formatClock(wakeAnchor, '12h')}
                </p>
                <p className="mt-1 text-[15px] text-ink">
                  Lights out between {formatClock(schedule.targetBedtimeMin, '12h')} and{' '}
                  {formatClock(wrapClock(schedule.targetBedtimeMin + 30), '12h')}.
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  {preferredCycles} cycles in bed, about {preferredCycles * 90 / 60} h asleep, plus your{' '}
                  {latency}-minute fall-asleep estimate.
                </p>
              </Card>
              {firstExperiment && (
                <Card>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium text-ink-muted">First experiment</p>
                    <span className="rounded-full border border-line px-2 py-0.5 text-xs font-medium">
                      Grade {firstExperiment.grade}
                    </span>
                  </div>
                  <p className="mt-1 text-[17px] font-semibold text-ink">{firstExperiment.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">{firstExperiment.why}</p>
                  <p className="mt-2 text-sm text-ink">{firstExperiment.how(draftProfile)}</p>
                </Card>
              )}
              <Card className="flex items-center gap-4">
                <CloudCompanion state={previewCompanion.state} size={96} />
                <div>
                  <p className="text-[15px] font-medium text-ink">Your cloud checks in here daily.</p>
                  <p className="mt-1 text-sm text-ink-muted">{previewCompanion.line}</p>
                </div>
              </Card>
              <p className="text-sm text-ink-muted">
                Everything stays on this device. Export a backup file any time from You.
              </p>
              {flags.length > 0 && (
                <Callout tone="warning" title={CLINICAL_COPY.flagTitle}>
                  <p className="text-sm">{CLINICAL_COPY.flagBody}</p>
                </Callout>
              )}
              {error && (
                <Callout tone="danger">
                  <p className="text-sm">{error}</p>
                </Callout>
              )}
            </div>
          )}
        </div>

        {/* Sticky footer CTA */}
        <div className="sticky bottom-0 -mx-4 mt-auto border-t border-line bg-bg/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur sm:-mx-5 sm:px-5">
          <Button full onClick={next} disabled={!canContinue || saving} loading={draft.step === TOTAL_STEPS && saving}>
            {draft.step === TOTAL_STEPS ? 'Start using Somnia' : 'Continue'}
          </Button>
          {draft.step === 1 && (
            <p className="mt-2 text-center text-xs text-ink-muted">
              18+ · {CLINICAL_COPY.disclaimerShort}
            </p>
          )}
        </div>
      </div>

      <BackupImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => navigate('/today', { replace: true })}
      />
    </div>
  );
}
