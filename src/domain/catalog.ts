// Frozen content catalogue: experiments, references, companion lines, onboarding copy.
// Content changes never touch logic. Re-run the domain tests after editing.
// Internal self-review date (no external clinician review; user decision Q8 B).

import type { CompanionState, ExperimentDef, Profile } from './types';
import { formatClock, wrapClock } from './time';

export const CATALOG_REVIEWED_ON = '2026-01-01';
export const FALLBACK_COMPANION_NAME = 'your cloud';
export const COMPANION_NAME_MAX = 24;

export const CLINICAL_COPY = {
  flagTitle: 'Worth a clinician visit',
  flagBody:
    "Some of your answers are worth mentioning to a doctor or sleep clinician. Somnia can't diagnose sleep apnea or other conditions, and these problems are treatable.",
  flagAck: "I've talked to a clinician",
  flagKeep: 'Keep visible',
  disclaimerShort:
    'Somnia is an educational sleep-rhythm tool. It is not a medical device and does not diagnose or treat any condition.',
  disclaimerFollow:
    'Talk to a clinician about persistent sleep problems.',
  under18:
    'Somnia is designed for adults 18 and over. Sleep needs and schedules change a lot in younger years, so please talk with a parent, school nurse, or clinician instead.',
  insomniaNote:
    'If you have trouble falling or staying asleep most nights for more than three months, CBT-I (cognitive behavioral therapy for insomnia) is the first-line treatment. Talk to a clinician; Somnia can support your routine alongside it.',
  aboutReviewNote: 'Content self-reviewed, not externally clinically reviewed.',
  privacyAccessNote:
    'Your data is not encrypted by Somnia beyond your browser and device protections. Anyone who can unlock this device and open this browser profile can open Somnia and see it.',
} as const;

export const GRADES: Record<'A' | 'B' | 'C', string> = {
  A: 'Guideline or strong consensus',
  B: 'Moderate evidence from controlled trials or consistent observational studies',
  C: 'Plausible with limited evidence',
};

export const GRADE_NOTE = 'No grade here is a promise of a specific result. Individual responses vary.';

export interface Reference {
  id: string;
  text: string;
}

export const REFERENCES: Reference[] = [
  {
    id: 'R1',
    text: 'Watson NF, Badr MS, Belenky G, et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the American Academy of Sleep Medicine and Sleep Research Society. J Clin Sleep Med. 2015;11(8):931-952.',
  },
  {
    id: 'R2',
    text: "Phillips AJK, Clerx WM, O'Brien CS, et al. Irregular sleep/wake patterns are associated with poorer academic performance and delayed circadian and sleep/wake timing. Sci Rep. 2017;7:3216.",
  },
  {
    id: 'R3',
    text: 'Lunsford-Avery JR, Engelhard MM, Navar AM, Kollins SH. Validation of the Sleep Regularity Index in older adults and associations with cardiometabolic risk. Sci Rep. 2018;8:14179.',
  },
  {
    id: 'R4',
    text: 'Wright KP Jr, McHill AW, Birks BR, Griffin BR, Rusterholz T, Chinoy ED. Entrainment of the human circadian clock to the natural light-dark cycle. Curr Biol. 2013;23(16):1554-1558.',
  },
  {
    id: 'R5',
    text: 'Chang AM, Aeschbach D, Duffy JF, Czeisler CA. Evening use of light-emitting eReaders negatively affects sleep, circadian timing, and next-morning alertness. Proc Natl Acad Sci USA. 2015;112(4):1232-1237.',
  },
  {
    id: 'R6',
    text: 'Drake C, Roehrs T, Shambroom J, Roth T. Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. J Clin Sleep Med. 2013;9(11):1195-1200.',
  },
  {
    id: 'R7',
    text: 'Ebrahim IO, Shapiro CM, Williams AJ, Fenwick PB. Alcohol and sleep I: effects on normal sleep. Alcohol Clin Exp Res. 2013;37(4):539-549.',
  },
  {
    id: 'R8',
    text: 'Mednick S, Nakayama K, Stickgold R. Sleep-dependent learning: a nap is as good as a night. Nat Neurosci. 2003;6(7):697-698.',
  },
  {
    id: 'R9',
    text: 'Brooks A, Lack L. A brief afternoon nap following nocturnal sleep restriction: which nap duration is most recuperative? Sleep. 2006;29(6):831-840.',
  },
  {
    id: 'R10',
    text: 'Milner CE, Cote KA. Benefits of napping in healthy adults: impact of nap length, time of day, age, and experience with napping. J Sleep Res. 2009;18(2):272-281.',
  },
  {
    id: 'R11',
    text: 'Tassi P, Muzet A. Sleep inertia. Sleep Med Rev. 2000;4(4):341-353.',
  },
  {
    id: 'R12',
    text: 'Edinger JD, Arnedt JT, Bertisch SM, et al. Behavioral and psychological treatments for chronic insomnia disorder in adults: an AASM systematic review, meta-analysis, and clinical practice guideline. J Clin Sleep Med. 2021;17(2):255-262.',
  },
  {
    id: 'R13',
    text: 'Irish LA, Kline CE, Gunn HE, Buysse DJ, Hall MH. The role of sleep hygiene in promoting public health: A review of empirical evidence. Sleep Med Rev. 2015;22:23-36.',
  },
  {
    id: 'R14',
    text: 'Carskadon MA, Dement WC. Normal human sleep: an overview. In: Kryger MH, Roth T, Dement WC, eds. Principles and Practice of Sleep Medicine. Elsevier.',
  },
  {
    id: 'R15',
    text: 'Buysse DJ, Reynolds CF 3rd, Monk TH, Berman SR, Kupfer DJ. The Pittsburgh Sleep Quality Index: a new instrument for psychiatric practice and research. Psychiatry Res. 1989;28(2):193-213.',
  },
  {
    id: 'R16',
    text: 'Johns MW. A new method for measuring daytime sleepiness: the Epworth Sleepiness Scale. Sleep. 1991;14(6):540-545.',
  },
  {
    id: 'R17',
    text: 'Roenneberg T, Allebrandt KV, Merrow M, Vetter C. Social jetlag and obesity. Curr Biol. 2012;22(10):939-943.',
  },
  {
    id: 'R18',
    text: 'Åkerstedt T, Gillberg M. Subjective and objective sleepiness in the active individual. Int J Neurosci. 1981;52(1-2):29-37.',
  },
];

export const REFERENCE_BY_ID: Record<string, Reference> = Object.fromEntries(
  REFERENCES.map((r) => [r.id, r]),
);

function fmt(profile: Profile, clockMin: number): string {
  return formatClock(clockMin, profile.timeFormat);
}

function cutoffMin(profile: Profile): number {
  return wrapClock(profile.targetBedtimeMin - 540);
}

function bedWindowEnd(profile: Profile): number {
  return wrapClock(profile.targetBedtimeMin + 30);
}

export const EXPERIMENTS: ExperimentDef[] = [
  {
    key: 'anchor_wake',
    title: 'Anchor your wake time',
    grade: 'B',
    area: 'morning',
    why: 'Waking at the same time keeps your body clock anchored. It matters more than a perfect bedtime.',
    how: (p) =>
      `Be awake within 30 minutes of ${fmt(p, p.wakeAnchorMin)} every day for 7 days, including weekends.`,
    sourceRefs: ['R2', 'R3'],
    autoMeasured: true,
  },
  {
    key: 'morning_light',
    title: 'Get light within an hour of waking',
    grade: 'B',
    area: 'morning',
    why: 'Morning light is the strongest signal for setting your clock earlier and more steadily.',
    how: () =>
      'Get 10 to 20 minutes of outdoor light within an hour of waking. A 10,000 lux lamp is a fallback.',
    sourceRefs: ['R4', 'R5'],
    autoMeasured: false,
  },
  {
    key: 'caffeine_cutoff',
    title: 'Set a caffeine cutoff',
    grade: 'B',
    area: 'day',
    why: 'Caffeine six hours before bed still measurably reduces sleep. Nine hours is a safer margin for most people.',
    how: (p) =>
      `No caffeine after ${fmt(p, cutoffMin(p))}, which is 9 hours before your ${fmt(p, p.targetBedtimeMin)} target bedtime.`,
    sourceRefs: ['R6'],
    autoMeasured: false,
  },
  {
    key: 'alcohol_free',
    title: 'Keep alcohol away from bedtime',
    grade: 'B',
    area: 'evening',
    why: 'Alcohol suppresses REM in the first half of the night and fragments sleep later on.',
    how: () =>
      'Keep alcohol at least 3 hours from bedtime, and aim for 4 alcohol-free nights this week.',
    sourceRefs: ['R7'],
    autoMeasured: false,
  },
  {
    key: 'wind_down_30',
    title: 'Dim the last 30 minutes before bed',
    grade: 'B',
    area: 'evening',
    why: 'Dim light and fewer alerts in the last half hour help melatonin rise on time.',
    how: (p) =>
      `Dim the lights and step away from bright screens 30 minutes before ${fmt(p, p.targetBedtimeMin)}.`,
    sourceRefs: ['R5', 'R13'],
    autoMeasured: false,
  },
  {
    key: 'nap_guardrail',
    title: 'Guard your naps',
    grade: 'B',
    area: 'day',
    why: 'Late or long naps can take the pressure out of bedtime and push your rhythm later.',
    how: (p) =>
      `Keep naps to 20 minutes, or finish a full cycle at least 4 hours before ${fmt(p, p.targetBedtimeMin)}.`,
    sourceRefs: ['R9', 'R10'],
    autoMeasured: true,
  },
  {
    key: 'consistent_bed_window',
    title: 'Lights out inside your window',
    grade: 'B',
    area: 'night',
    why: 'A steady lights-out time works with a steady wake time to tighten your whole rhythm.',
    how: (p) =>
      `Start winding down so lights go out between ${fmt(p, p.targetBedtimeMin)} and ${fmt(p, bedWindowEnd(p))}.`,
    sourceRefs: ['R2', 'R3'],
    autoMeasured: true,
  },
  {
    key: 'cool_dark_quiet',
    title: 'Cool, dark, quiet bedroom',
    grade: 'C',
    area: 'night',
    why: 'A cool, dark, quiet room supports the drop in core temperature that comes with sleep.',
    how: () =>
      'Aim for 17 to 19 C (63 to 66 F), block outside light, and reduce noise.',
    sourceRefs: ['R13'],
    autoMeasured: false,
  },
  {
    key: 'earlier_meal',
    title: 'Finish dinner 3 hours before bed',
    grade: 'C',
    area: 'evening',
    why: 'Late heavy meals can disturb sleep and make bedtime less settled.',
    how: (p) => `Finish your main meal at least 3 hours before ${fmt(p, p.targetBedtimeMin)}.`,
    sourceRefs: ['R13'],
    autoMeasured: false,
  },
];

export const EXPERIMENT_BY_KEY: Record<string, ExperimentDef> = Object.fromEntries(
  EXPERIMENTS.map((e) => [e.key, e]),
);

export const FOUNDATION = {
  key: 'seven_to_nine_hours',
  title: 'Protect 7 to 9 hours of sleep opportunity',
  grade: 'A' as const,
  area: 'night' as const,
  why: 'Adults need at least 7 hours of sleep a night for health and alertness. Somnia aims for 7 to 9 hours of sleep, with your fall-asleep time on top.',
  how: (p: Profile) =>
    `Aim to be asleep for 7 to 9 hours. Your current window is about ${Math.round((p.preferredCycles * 90) / 60)} h of sleep.`,
  sourceRefs: ['R1'],
};

export const COMPANION_TEMPLATE_LINES: Record<CompanionState, string[]> = {
  calm: [
    "I'm here. Your wake anchor is {anchor}.",
    "One night at a time. Tonight's window opens at {bedtime}.",
  ],
  bright: [
    'Morning. A few minutes of daylight now helps set your clock.',
    'Good morning. Your anchor today is {anchor}.',
  ],
  sleepy: ['Late hour. Dim the lights and let\'s wind down.', "Lights out at {bedtime}. I'll be here."],
  cheering: [
    'Logged. Right inside your window.',
    'Another night within your wake band, nicely done.',
    'Check-in saved. Small repeats are how timing sticks.',
  ],
  concerned: [
    'Bedtime drifted later twice this week. Want to make lights-out the focus?',
    "You've slept under six hours two nights running. Tonight, protect your window if you can.",
  ],
  thinking: ['Reading your week.'],
};

export function renderCompanionLine(
  template: string,
  profile: Pick<Profile, 'timeFormat' | 'wakeAnchorMin' | 'targetBedtimeMin'>,
): string {
  return template
    .replaceAll('{anchor}', formatClock(profile.wakeAnchorMin, profile.timeFormat))
    .replaceAll('{bedtime}', formatClock(profile.targetBedtimeMin, profile.timeFormat));
}

export const LATENCY_OPTIONS = [
  { value: '<10', label: 'Under 10 minutes', minutes: 5 as const },
  { value: '10-20', label: '10 to 20 minutes', minutes: 15 as const },
  { value: '20-40', label: '20 to 40 minutes', minutes: 30 as const },
  { value: '40+', label: 'Over 40 minutes', minutes: 45 as const },
] as const;

export const SLEEP_NEED_OPTIONS = [7, 7.5, 8, 8.5, 9] as const;

export const GOAL_OPTIONS = [
  { value: 'alertness', label: 'Feel more alert' },
  { value: 'regularity', label: 'More regular schedule' },
  { value: 'quality', label: 'Better sleep quality' },
  { value: 'shifts', label: 'Manage irregular shifts' },
  { value: 'understanding', label: 'Understand my rhythm' },
] as const;

export const HABIT_OPTIONS = [
  { value: 'screens_in_bed', label: 'Screens in bed' },
  { value: 'late_meals', label: 'Late meals' },
  { value: 'rotating_shifts', label: 'Rotating shifts' },
  { value: 'none', label: 'None of these' },
] as const;

export const AGE_BANDS = [
  { value: '18-24', label: '18 to 24' },
  { value: '25-44', label: '25 to 44' },
  { value: '45-64', label: '45 to 64' },
  { value: '65+', label: '65 and over' },
  { value: 'under-18', label: 'Under 18' },
] as const;

export const EVENT_TYPES = [
  { value: 'caffeine', label: 'Caffeine' },
  { value: 'alcohol', label: 'Alcohol' },
  { value: 'exercise', label: 'Exercise' },
  { value: 'screen', label: 'Screen time' },
  { value: 'meal', label: 'Late meal' },
  { value: 'stress', label: 'Stress' },
  { value: 'travel', label: 'Travel' },
  { value: 'illness', label: 'Illness' },
  { value: 'shift', label: 'Shift' },
  { value: 'other', label: 'Other' },
] as const;

export const REPORT_HEADLINES = {
  steadier: 'Your rhythm got steadier this week.',
  wobbly: 'A wobbly week. One change is enough.',
  steady: 'Your week held fairly steady.',
  baseline: 'Building your baseline.',
} as const;

export const EVIDENCE_GRADE_NOTE =
  'A = guideline or strong consensus. B = moderate evidence from controlled trials or consistent observational studies. C = plausible with limited evidence.';
