# Somnia: Agent Handoff

> Version 1.5 · Build contract for the implementation agent. Device-only, no backend/accounts, dark-only lavender-on-black "Signal" design (Archivo + Bricolage Grotesque + IBM Plex Mono), ADHD-friendly simplification (4 primary tabs, one focus at a time, progressive disclosure, first-run Planner/Rhythm tours, reset tooling, footer disclaimer only on Today), companion named by the user (default "your cloud"), GitHub Pages later, no LLM chat, English only.
> Read in this order: `USER_DECISIONS.md` (what and why), `DESIGN.md` (how it looks and behaves), then this file (how to build it and prove it works).
> Vocabulary follows the codebase-design skill: **module**, **interface**, **implementation**, **seam**, **adapter**, **depth**, **leverage**, **locality**. Use those words in code comments and PR notes.

---

## 0. Implementation status

This repository now contains the v1 build at `D:\Dev\somnia`:

- **Core**: pure `src/domain/*` modules (time, planner, regularity, patterns, remPlan, weeklyReport, companion, circadian, catalog) with 92 domain unit tests.
- **Data**: `SomniaStore` seam with `DexieStore` (production) and `MemoryStore` (tests); `data/backup.ts` (JSON export/parse/replace/merge), `data/exportIos.ts` (CSV + delete-all), `data/ics.ts`, `data/reportJob.ts`. 29 data/ICS/report unit tests and 25 token-contrast tests cover the rest.
- **Screens** (ADHD-simplified, lavender-on-black Signal design): Onboarding (6 steps, goals chips removed), Today (date + single greeting, companion, Tonight, one focus with **Open your REM plan** button, slim banners; no More plans block), Plan (secondary, reached from Today's button; **Return to homepage** button; What shifts your clock cards; visible "More plans you can add" list; library collapsed), Planner (single recommended result, other options behind a disclosure; first-run 3-step tour), Rhythm (Clock, Progress, Patterns, Reports; first-run 3-step tour on the layout; What shifts your clock removed from Clock), You (Backup and data merged with Reset app; temperature unit removed from UI), Evidence, Privacy, NotFound. Four primary tabs: Today, Planner, Rhythm, You. Companion in `src/ui/companion/CloudCompanion.tsx`; tours in `src/ui/components/PageTour.tsx`.
- **PWA**: `vite-plugin-pwa` service worker, generated icons in `public/icons/`, `.nojekyll`, prepared `.github/workflows/deploy.yml`, `scripts/build-pages.mjs`, `scripts/verify-pages-build.mjs`.
- **Tests**: `npm test` runs 156 tests (121 unit, 25 token, 10 component); `npm run test:e2e` runs 7 Playwright smoke journeys on desktop and mobile Chrome (onboarding, planner 3 pm, seeded journey, offline planner, zero serious/critical axe violations). A dev-only `window.__somniaSeedDemo()` hook in `main.tsx` seeds a 14-day profile for demos and E2E.
- **Tours and reset**: `PageTour` reads/writes localStorage keys `somnia.tour.planner` and `somnia.tour.rhythm`; tours appear on first open and replay after a reset. `main.tsx` bootstraps a one-time reset (`somnia.resetForTours.v1`) so this build starts fresh, and `/?reset=1` forces a reset; You → Backup and data → "Reset app and replay onboarding" wipes local data and returns to `/welcome`.
- **Not published**: no git remote, no push, no GitHub Pages deployment. Everything is local.

---

## 1. Mission and non-goals

Build the Somnia PWA at `D:\Dev\somnia`: a device-only web app for phone and laptop that helps an adult steady their sleep-wake timing, understand their circadian rhythm, plan sleep and naps (including the 3 pm case), track consistency, record unusual patterns, receive weekly reports, and interact with the companion cloud (named by the user, default "your cloud").

Non-goals are in `USER_DECISIONS.md` section 4. Do not add wearables, AI chat, social features, payments, native shells, cloud sync, accounts, or extra screens.

**North star for the build:** a user can finish onboarding, log sleep offline, get the 3 pm planner answer in under two seconds, and read a correct weekly report after 7 seeded days, on a 375px phone and a 1280px laptop, with all accessibility checks passing.

---

## 2. Repository, stack, and commands

### 2.1 Stack

| Layer | Choice | Notes |
|---|---|---|
| Build | Vite 6+, React 19, TypeScript strict | Single-page app, route-level lazy loading |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + `tokens.css` | Tokens from `DESIGN.md` section 2 as CSS custom properties in OKLCH; Tailwind `@theme` maps to them |
| Routing | React Router v7 (declarative) | Routes in section 7 |
| Local data | Dexie 4 (IndexedDB) + `dexie-react-hooks` | Local-first source of truth |
| Backend | None | No server, no accounts, no network calls for user data. JSON backup file for export/import. |
| Dates | `date-fns` v4 + `@date-fns/tz` (`TZDate`) | All timezone math goes through `domain/time.ts` |
| Validation | `zod` | Onboarding payloads and forms |
| Icons | `lucide-react` | No emoji icons |
| Fonts | `@fontsource-variable/archivo`, `@fontsource-variable/bricolage-grotesque`, `@fontsource/ibm-plex-mono` | Self-hosted via Fontsource imports in `src/main.tsx`; no serif |
| Motion | CSS transitions/keyframes only | No animation library |
| Charts | Hand-built SVG in `src/ui/charts/` | No chart library |
| State | React context + Dexie live queries | No global store library |
| Tests | Vitest, Testing Library, `fake-indexeddb`, Playwright, `@axe-core/playwright` | Domain tests are pure |
| PWA | `vite-plugin-pwa` (Workbox) | Precache shell and fonts; navigation fallback; update prompt |
| Hosting | GitHub Pages (project site, deploy later) | Prepare base path `/somnia/` (`VITE_BASE_PATH`), `404.html` SPA fallback, and `.github/workflows/deploy.yml`; do not publish unless the user asks |
| Package manager | npm (`package-lock.json`) | Node 22 LTS. pnpm was not enabled on this machine (corepack EPERM); npm scripts are the source of truth. |

Do not add: a UI kit, chart library, animation library, state library, CSS-in-JS, an LLM SDK, any backend SDK, or an analytics SDK.

### 2.2 Commands

```bash
cd /d/Dev/somnia
npm install
npm run dev          # http://localhost:5173
npm run typecheck
npm run lint
npm test             # Vitest, single run
npm run test:e2e     # Playwright (uses the installed Chrome channel; no browser download)
npm run build        # local build, base /
npm run build:pages  # GitHub Pages build, base /somnia/, includes 404.html
npm run verify:pages # asserts base-prefixed assets, manifest, deep-link fallback
```

### 2.3 Environment variables

`.env.local` (optional, never committed), with `.env.example` in the repo:

```
VITE_BASE_PATH=/            # local dev; set to /somnia/ for the GitHub Pages build
```

There are no secrets, API keys, or service URLs. The app makes zero network requests for user data; the only requests are for its own static assets and self-hosted fonts. In local development use `npm run dev` on `http://localhost:5173`. The GitHub Pages production build is produced with `npm run build:pages` (it sets `/somnia/` in Node, avoiding Git Bash path mangling); deployment is deferred and must not be run without the user's go-ahead (see section 9).

Create a git repository in `D:\Dev\somnia` (the repo will be named `somnia`, matching the base path). Do not add remotes or push.

### 2.4 Folder layout

```
D:\Dev\somnia
  index.html
  public/
    icons/ (192, 512, maskable-512, apple-touch-180, favicon)
  .github/workflows/deploy.yml   # GitHub Pages build (prepared, not run unless user asks)
  src/
    main.tsx
    app/
      router.tsx
      AppShell.tsx            # sidebar (desktop) + bottom tabs (mobile) + outlet
      OnboardingGuard.tsx
      ErrorBoundary.tsx
    domain/                   # pure TypeScript, no React, no Dexie
      types.ts
      time.ts
      planner.ts
      regularity.ts
      patterns.ts
      remPlan.ts
      weeklyReport.ts
      companion.ts
      catalog.ts              # frozen content: experiments, references, companion lines, onboarding text
    data/                     # seams and adapters
      store.ts                # SomniaStore interface
      dexieStore.ts           # IndexedDB adapter
      memoryStore.ts          # in-memory adapter for tests
      db.ts                   # Dexie schema
      backup.ts               # JSON backup export/import/merge/validate (deep module)
      exportIos.ts            # CSV export + delete-all
      ics.ts                  # .ics generator (pure)
      reportJob.ts            # ensures latest complete weekly report exists
    hooks/
      useNow.ts               # injectable clock for UI
      useSomniaData.ts        # live queries + store actions
    ui/
      tokens.css              # dark-only token table from DESIGN.md 2.1
      components/             # Button, Field, TimeField, Card, Sheet, Dialog, Toast,
                              # Skeleton, EmptyState, Badge, SegmentedControl, Callout, MetricRow
      charts/                 # RhythmDial, NightTimingChart, LoggingHeatStrip, TrendLine, TimeRail
      companion/CloudCompanion.tsx  # SVG companion, states from DESIGN.md 4.6
    features/
      onboarding/  today/  plan/  planner/  rhythm/  reports/  you/
  tests/
    e2e/ (playwright specs, fixtures, seed helper)
  scripts/verify-pages-build.mjs   # checks 404.html, base paths, manifest, deep-link fallback
  vite.config.ts  tsconfig.json  playwright.config.ts  eslint.config.js
```

---

## 3. Architecture: deep modules and seams

### 3.1 Dependency rule

```
features/* and ui/*  ->  hooks/*  ->  data/* (interfaces)  ->  adapters
        \                 \
         \                 -> domain/* (pure functions, zero I/O)
```

- `domain/*` imports only `domain/types.ts` (and catalogue constants). No `Date.now()`, no `new Date()` without arguments, no timezone from the machine: always receive `now: Date` and `tz: string`. This is the test surface.
- `features/*` never compute sleep math. They call domain functions with data from hooks and render view models.
- `data/*` adapters never contain sleep logic.
- `ui/components` and `ui/charts` are presentational: props in, events out, no data fetching.

### 3.2 Modules and their interfaces

| Module | Interface (what callers learn) | What it hides | Depth claim |
|---|---|---|---|
| `domain/time.ts` | 7 small functions: `resolveNextLocal`, `localClockMin`, `localDateOf`, `circularDiffMin`, `circularMean`, `circularMedian`, `formatClock` (+ `startOfLocalDay`) | DST gaps and overlaps, TZDate construction, circular statistics, 12h/24h formatting | Every clock-time bug has one home |
| `domain/planner.ts` | `planSleep(input): PlannerResult` | Cycle math, latency, nap versus main classification, late-nap rule, daytime main-sleep caveat, wake-at shift rule, option ordering, copy keys | One call powers both planner modes and the 3 pm answer |
| `domain/regularity.ts` | `summarizeRegularity({logs, profile, now, windowDays?}): RegularitySummary` | SRI algorithm, covered-date selection, circular mean/SD, midpoint and social jetlag, streaks, previous-window deltas | All consistency numbers come from one function |
| `domain/patterns.ts` | `detectPatterns({logs, events, profile, now, feedback}): Pattern[]` | 12 rules, thresholds, dedupe, dismissal windows, severity escalation, copy assembly | One deterministic list; no UI rule code |
| `domain/remPlan.ts` | `scoreRemSupport(input): RemSupportScore`, `buildRemPlan(input): RemPlan` | Score weights, neutral values, confidence rules, experiment selection priority, active limit, progress calculation | Plan screen and report import the same two functions |
| `domain/weeklyReport.ts` | `latestCompleteWeek(now, tz)`, `buildWeeklyReport(input): ReportPayload` | Week boundaries, baseline threshold, outcomes, previous-week deltas, next focus, companion headline | Reports are reproducible snapshots |
| `domain/companion.ts` | `companionPresence(input): {state, line, reportLine?}` | State priority order, deterministic line selection, no-guilt copy | UI never invents companion behavior |
| `domain/catalog.ts` | Frozen data + types: `EXPERIMENTS`, `REFERENCES`, `COMPANION_LINES`, `PATTERN_COPY`, onboarding options | All health copy and citations in one reviewable file | Content changes never touch logic |
| `data/store.ts` + adapters | `SomniaStore` interface (CRUD for profile, logs, events, experiments, check-ins, feedback, reports, meta) | Dexie tables, quota errors, in-memory test double | The real seam: Dexie adapter + memory adapter |
| `data/backup.ts` | `createBackup({...}): BackupFile`, `parseBackup(text): BackupSummary | BackupError`, `applyBackup(file, mode): ImportResult` | File schema versioning, zod validation, replace vs merge, last-write-wins by `updatedAt`, record counts | UI only picks a file and a mode |
| `data/reportJob.ts` | `ensureLatestReport(deps): Promise<{created: boolean}>` | Week-complete check, in-flight guard, idempotent report build and store | One call from the data hook; no duplicate reports |
| `data/ics.ts` | `buildScheduleIcs({profile, startDate, nights}): string` | ICS escaping, UTC conversion, stable UIDs | Pure and testable |
| `ui/charts/*` | One prop-driven component each, view model in, event out | SVG math, ticks, hit areas, table disclosure | Reused by Rhythm and Reports |

Seam discipline: `domain` functions take plain data and return plain data, so they are testable with no mocks. `SomniaStore` has both a Dexie adapter and an in-memory adapter, so the seam is real and tests run without IndexedDB. Do not introduce an interface for something with only one implementation unless this document names it.

### 3.3 Data flow

1. UI action (e.g., save sleep log) builds the record with `crypto.randomUUID()`, sets `updatedAt = new Date().toISOString()`, and calls `store.upsertSleepLog(record)`.
2. `DexieStore` writes the row and returns. UI updates through Dexie live queries. A write failure rejects with a `StorageError` and the UI shows the callout copy in DESIGN 6.2.
3. Nothing leaves the device. The only background data job is `ensureLatestReport`, which runs after logs/profile load and stores a snapshot when a completed week has none.
4. Screens recompute view models with `useMemo(() => summarizeRegularity(...), [logs, profile, nowBucket])` where `nowBucket` comes from `useNow(60_000)`.

---

## 4. Domain types (`src/domain/types.ts`)

```ts
export type ClockMin = number;        // 0..1439, local wall-clock minutes
export type ISODate = string;         // 'YYYY-MM-DD'
export type ISODateTime = string;     // ISO 8601 instant with Z or offset
export type Tz = string;              // IANA, e.g. 'Europe/Berlin'
export type TimeFormat = '12h' | '24h';

export type ClinicalFlag =
  | 'snoring_gasping'
  | 'breathing_pauses'
  | 'sleepy_driving_working'
  | 'frequent_sleepiness';

export interface Profile {
  id: 'local';                         // single device profile
  displayName: string | null;
  companionName: string | null;        // trimmed max 24 chars; null or '' displays as "your cloud"
  timezone: Tz;
  wakeAnchorMin: ClockMin;             // 7:00 am = 420
  targetBedtimeMin: ClockMin;          // derived: circular(wakeAnchorMin - (sleepLatencyMin + 90 * preferredCycles))
  preferredCycles: 4 | 5 | 6;          // 6 when sleepNeedMin >= 510, else 5
  sleepLatencyMin: 5 | 15 | 30 | 45;
  sleepNeedMin: number;                // 420..540 in 30-minute steps
  chronotype: 'early' | 'intermediate' | 'late' | null;
  timeFormat: TimeFormat;
  temperatureUnit: 'C' | 'F';
  flags: ClinicalFlag[];
  flagsAcknowledgedAt: ISODateTime | null;
  onboardingAnswers: OnboardingAnswers | null;
  onboardingCompletedAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface OnboardingAnswers {
  usualBedtimeMin: ClockMin | null;
  usualWakeMin: ClockMin | null;
  freeDayWakeMin: ClockMin | null;
  latencyChoice: '<10' | '10-20' | '20-40' | '40+' | null;
  sleepNeedMin: number | null;
  caffeineCups: 0 | 1 | 2 | 3 | null;          // 3 means 3+
  lastCaffeineMin: ClockMin | null;
  alcoholNightsPerWeek: number | null;          // 0..7
  habits: Array<'screens_in_bed' | 'late_meals' | 'rotating_shifts' | 'none'>;
  sleepiness: 'rarely' | 'sometimes' | 'often' | null;
  fellAsleepDrivingOrWorking: boolean | null;
  snoringOrGasping: 'no' | 'yes' | 'unsure' | null;
  noticedBreathingPauses: 'no' | 'yes' | 'unsure' | null;
  goals: Array<'alertness' | 'regularity' | 'quality' | 'shifts' | 'understanding'>;
  ageBand: '18-24' | '25-44' | '45-64' | '65+' | 'under-18' | null;
}

export interface SleepLog {
  id: string;
  kind: 'night' | 'nap';
  sleepStart: ISODateTime;
  wakeTime: ISODateTime;
  localDate: ISODate;                  // date of wakeTime in `timezone` at time of write
  timezone: Tz;
  quality: 1 | 2 | 3 | 4 | 5 | null;
  awakenings: number | null;
  note: string | null;                 // <= 140 chars
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt: ISODateTime | null;
}

export type DayEventType =
  | 'caffeine' | 'alcohol' | 'exercise' | 'screen' | 'meal'
  | 'stress' | 'travel' | 'illness' | 'shift' | 'other';

export interface DayEvent {
  id: string;
  occurredAt: ISODateTime;
  localDate: ISODate;
  timezone: Tz;
  type: DayEventType;
  amount: string | null;               // <= 40 chars
  note: string | null;                 // <= 100 chars
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt: ISODateTime | null;
}

export interface Experiment {
  id: string;
  key: ExperimentKey;
  status: 'suggested' | 'active' | 'done' | 'dismissed';
  startDate: ISODate | null;
  endDate: ISODate | null;             // startDate + 6 days for a 7-day run
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ExperimentCheckin {
  id: string;
  experimentId: string;
  localDate: ISODate;
  done: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface PatternFeedback {
  id: string;
  kind: PatternKind;
  localDate: ISODate;                  // the pattern's date
  status: 'confirmed' | 'dismissed';
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface WeeklyReportRow {
  id: string;                          // `report_${weekStart}`
  weekStart: ISODate;
  payload: ReportPayload;
  generatedAt: ISODateTime;
  updatedAt: ISODateTime;
}
```

Additional types (`PlanOption`, `PlannerResult`, `RegularitySummary`, `Pattern`, `ExperimentDef`, `RemPlan`, `RemSupportScore`, `ReportPayload`, `CompanionState`) live beside their modules and are shown in section 5. There are no user ids, auth fields, or theme preference fields anywhere: the app has one local profile and one dark theme. `companionDisplayName(profile)` (in `domain/companion.ts`) returns `profile.companionName?.trim() || 'your cloud'`.

---

## 5. Algorithms, formulas, and test vectors

All formulas are deterministic. All "clock" comparisons use circular arithmetic on 1440 minutes. All day-based windows use the profile timezone.

### 5.1 Time foundations (`domain/time.ts`)

- `resolveNextLocal(clockMin, tz, now)`: build today's local date in `tz` at `clockMin`. If that instant is `<= now + 60s`, add one calendar day local. Return `{ at, localDateOf(at), shiftedDays }` and a DST note when needed.
  - **DST gap** (nonexistent wall time, e.g. `Europe/Berlin` 2026-03-29 02:30): TZDate normalizes forward; detect that the formatted hour differs from the requested hour, return the normalized instant, and set note: `"2:30 am doesn't exist on this date in your timezone; using 3:30 am."`
  - **DST overlap** (repeated wall time, e.g. `Europe/Berlin` 2026-10-25 02:30): choose the first occurrence and set note: `"2:30 am happens twice on this date in your timezone; using the first one."`
- `circularDiffMin(a, b)`: signed smallest difference in `[-720, 720)`, positive means `a` is later than `b` on the clock.
- `circularMedian(values)`: rotate values around the largest gap and take the standard median of the unwrapped values, then wrap.
- `circularMean(values)`: unwrap around the circular median and average, then wrap.
- `formatClock(min, format)`: `'12h'` -> `"11:15 pm"` (lowercase, no leading zero on hour), `'24h'` -> `"23:15"`.
- Derivation of profile schedule: `targetBedtimeMin = wrap(wakeAnchorMin - sleepLatencyMin - 90 * preferredCycles)`. Bed window on screen is `[targetBedtimeMin, targetBedtimeMin + 30]` (target bedtime is the earliest lights-out). `preferredCycles = sleepNeedMin >= 510 ? 6 : 5`.

### 5.2 Planner (`domain/planner.ts`)

Selection is a pure function of inputs:

```ts
planSleep({
  mode,             // 'sleepAt' | 'wakeAt'
  clockMin,         // user's chosen time (already explicit AM/PM or 24h)
  intent,           // 'auto' | 'nap' | 'main' (only meaningful for sleepAt)
  profile,          // timezone, wakeAnchorMin, targetBedtimeMin, sleepLatencyMin, preferredCycles
  now,
}): PlannerResult
```

**Night window (circular):** from `targetBedtimeMin - 90` to `wakeAnchorMin + 60`. Auto intent = `main` when the resolved sleep clock falls inside it, else `nap`. For the worked profile: target bedtime 23:15, wake anchor 07:00, night window 21:45 to 08:00. 3:00 pm (15:00) is outside, so Auto chooses nap.

**Constants:** `CYCLE = 90`, `POWER_NAP = 20`, `POWER_NAP_ASLEEP_EST = 12`, `NAP_LATE_GUARD = 240` (4 hours before target bedtime).

**sleepAt -> nap:**
- `power_nap`: wake = sleep + 20 min; `timeInBedMin = 20`, `asleepMin = 12` (estimate), `remHint = 'unlikely'`.
- `full_cycle`: wake = sleep + latency + 90; `timeInBedMin = latency + 90`, `asleepMin = 90`, `cycles = 1`, `remHint = 'possible'`.
- **Ordering:** if the full-cycle wake falls within 4 hours before `targetBedtimeMin` on the clock (i.e., `0 < circularDiffMin(targetBedtimeMin, wakeClock) <= 240`), add caveat `late_full_cycle_nap`, mark `power_nap` recommended, and order `[power_nap, full_cycle]`. Otherwise order `[full_cycle, power_nap]` with `full_cycle` recommended.

**sleepAt -> main:** options `main_4`, `main_5`, `main_6` where wake = sleep + latency + 90 * n. `recommended` for `preferredCycles`. Order `[preferred, other two with longer first]`: for preferred 5 -> `[main_5, main_6, main_4]`. If the resolved sleep clock is **outside** the night window, add caveat `daytime_main_sleep`.

**sleepAt under auto -> nap results also include `daytimeMain`:** the same `main_4/5/6` wake times for the user to expand ("Need a full night starting then?"), with the `daytime_main_sleep` caveat. `PlannerResult.daytimeMain` is always present in sleepAt mode when the resolved intent is `nap`. This drives the disclosure in DESIGN.md 6.4.

**wakeAt:** resolve the next occurrence of `clockMin` as the wake instant, then for each `n` in 4, 5, 6: lightsOut = wake - (latency + 90n). If the latest feasible bedtime (`n = 4`) is `< now + 30 min` (or already passed), resolve wake at the following day instead and set the date label accordingly. Order `[preferred, longer, shorter]`. `intent` is `'main'`; `autoResolved = false`; no naps.

**Option reason and note copy keys** (exact strings live in `domain/catalog.ts`; tests assert keys, UI renders strings):

| id | reason | note |
|---|---|---|
| `power_nap` | "A short nap limits grogginess and takes the edge off sleepiness." | "A 20-minute nap rarely reaches REM." |
| `full_cycle` | "One full 90-minute cycle gives you a chance to reach REM in the final third." | "Expect up to 15 minutes of grogginess after waking." |
| `main_5` | "Five 90-minute cycles give you about 7 h 30 m of sleep, inside the 7 to 9 hour range." | null |
| `main_6` | "Six cycles adds a full cycle if you are catching up on sleep or feel best on 8 to 9 hours." | null |
| `main_4` | "Four cycles is the minimum option. Use it only when time is short." | null |
| `wakeAt` shared note | (reason per cycle option above) | "These bedtimes protect at least 4 full cycles before your wake time." |

**Always-present notes in PlannerResult:**
- `"Your wake anchor is {formatted wakeAnchor}. Keep it within 30 minutes, even after a short night."`
- `"Calculated from a 90-minute sleep cycle and your {latency}-minute fall-asleep estimate. Individual nights vary."`
- If the input time resolved to the next day: date label note `"Using tomorrow's {time}."` (drives the date label in UI).

**Caveats:**

| code | message |
|---|---|
| `late_full_cycle_nap` | "This nap ends close to your bedtime. The 20-minute reset is less likely to steal your sleepiness tonight." |
| `daytime_main_sleep` | "A main sleep that starts during your day runs against your body clock. Choose this only if your schedule requires daytime sleep." |

DST notes are returned in `resolved.dstNote` (not in `caveats`); the planner renders them under the time field. `CaveatCode = 'late_full_cycle_nap' | 'daytime_main_sleep'`.

**Worked vectors** (profile: `wakeAnchorMin = 420`, latency 15, sleepNeed 480, preferredCycles 5 -> `targetBedtimeMin = 1395` (23:15), `tz = 'UTC'`, `now = 2026-06-10T10:00:00Z`):

1. **The 3 pm case.** `mode: 'sleepAt', clockMin: 900, intent: 'auto'` -> `intent: 'nap'`, `autoResolved: true`.
   - `options[0] = full_cycle`: lightsOut `15:00`, wake `16:45`, timeInBed 105, asleep 90, cycles 1, remHint `possible`, recommended true.
   - `options[1] = power_nap`: wake `15:20`, timeInBed 20, asleep 12, cycles null, remHint `unlikely`, recommended false.
   - `caveats`: none.
   - `daytimeMain.wakeOptions`: `main_4` 21:15, `main_5` 22:45, `main_6` 00:15 (next day), with caveat `daytime_main_sleep`.
2. **The 7 am wake.** `mode: 'wakeAt', clockMin: 420, intent: 'auto'` -> wake `2026-06-11T07:00:00Z`.
   - Order: `main_5` lightsOut 23:15 (2026-06-10), `main_6` 21:45, `main_4` 00:45 (2026-06-11). inBed: 465, 555, 375. asleep: 450, 540, 360. recommended `main_5`.
3. **Late-day nap.** `mode: 'sleepAt', clockMin: 1200 (20:00), intent: 'auto'` -> nap; full cycle ends 21:45, `circularDiffMin(1395, 1305) = 90 <= 240` -> caveat `late_full_cycle_nap`; order `[power_nap (20:20), full_cycle (21:45)]`, `power_nap.recommended = true`.
4. **Night sleep.** `mode: 'sleepAt', clockMin: 1395, intent: 'auto'` -> main. Order `[main_5 (wake 07:00 next day), main_6 (08:30), main_4 (05:30)]`. No caveat.
5. **Past-the-bedtime wakeAt shift.** `now = 2026-06-10T06:00:00Z`, `mode: 'wakeAt', clockMin: 420` -> next 07:00 is 2026-06-10T07:00, but `main_4` lightsOut 00:45 already passed, so wake shifts to 2026-06-11T07:00; no caveat is added (the shift resolves it) and the UI date label shows "Tomorrow".
6. **DST.** `tz = 'Europe/Berlin'`, `now = 2026-03-28T22:00:00Z`, `mode: 'sleepAt', clockMin: 150 (02:30), intent: 'main'` -> resolved 2026-03-29 03:30 CEST with the gap note.

`PlannerResult` shape:

```ts
type PlannerResult = {
  mode: 'sleepAt' | 'wakeAt';
  intent: 'nap' | 'main';
  autoResolved: boolean;
  options: PlanOption[];                     // recommended first
  caveats: Array<{ code: CaveatCode; message: string }>;
  notes: string[];
  daytimeMain: { wakeOptions: PlanOption[]; caveat: string } | null;
  resolved: { at: ISODateTime; localDate: ISODate; shiftedDays: number; dateLabel: 'Today' | 'Tomorrow' | string; dstNote: string | null };
};
```

### 5.3 Regularity (`domain/regularity.ts`)

Inputs: non-deleted logs, profile, `now`, `windowDays = 7`. Local window = the last `windowDays` local dates ending on `localDateOf(now, tz)` (inclusive). Night metrics use logs with `kind === 'night'` and `localDate` in the window. Naps count only toward SRI and the sleep chart.

**Asleep duration estimate per night:** `asleepMin = max(0, (wakeTime - sleepStart)/60000 - profile.sleepLatencyMin)`.

**SRI (Phillips et al., 2017).**
1. Candidate dates = the 7 window dates that have at least 30 minutes of sleep (from any log) overlapping that local calendar date. A night 23:00 to 07:00 contributes 60 asleep minutes to the first date's 23:00 to 24:00 and 420 to the next date's 00:00 to 07:00.
2. Build `asleep[date][minute]` boolean arrays, length 1440, by marking local clock minutes covered by any sleep interval.
3. If fewer than 4 candidate dates: `sri = null`, `regularityScore = null`, `band = 'baseline'`.
4. Otherwise, for every unordered pair of candidate dates, `p_ij = (matched minutes) / 1440`. `p_same = mean(p_ij)`. `sri = 100 * (2 * p_same - 1)` (range -100 to 100, rounded to 2 decimals).
5. `regularityScore = round(clamp(sri, 0, 100))`.
6. Bands: `< 40 irregular`, `40-69 building`, `70-84 steady`, `>= 85 strong`, else `baseline`.

**Test vectors:**
- Seven identical days of sleep 23:00 to 07:00 -> `sri = 100.00`, score 100, band strong.
- Alternating days A (sleep 23:00 to 07:00) and B (sleep 03:00 to 11:00), sequence A,B,A,B,A,B,A: 21 pairs, 9 same-type pairs at 1.0 and 12 cross pairs at 960/1440 = 0.6667 -> `p_same = 17/21 = 0.80952`, `sri = 61.90`, score 62, band building.
- Only 3 covered dates -> `sri = null`, band baseline.
- Minutes are local wall-clock minutes; DST days are still compared on 1440 clock minutes (documented simplification).

**Other metrics:**
- `wakeSdMin`: sample SD (n - 1) of wake clock minutes across window nights, unwrapped relative to their circular median. Null if fewer than 2 nights.
- `midpoint`: per night, continuous midpoint `sleepStart + (wakeTime - sleepStart) / 2`, converted to local clock minutes and unwrapped. `midpointMeanMin`, `midpointSdMin`.
- `socialJetlagMin`: `|circularDiffMin(meanMidpoint(weekendWakeDates), meanMidpoint(weekdayWakeDates))|` where weekend = wake `localDate` falls on Saturday or Sunday, requiring at least 2 nights in each group; else null.
- `durationMeanMin`: mean of `asleepMin` across window nights; `durationMeanDeltaMin` compares with the previous 7-day window when that window has at least 4 nights.
- `adherencePct`: share of window nights where sleep start clock is within `[targetBedtimeMin - 15, targetBedtimeMin + 30]` circularly AND wake clock is within `wakeAnchorMin ± 30` circularly. Displayed as "5 of 7 nights in your window".
- `streak.logging`: consecutive local dates ending today (or yesterday if today has no log yet) with at least one non-deleted sleep log.
- `streak.anchor`: consecutive local dates ending today (or yesterday) with a night log waking within `wakeAnchorMin ± 30`.
- **Habitual timing (learned):** `habitual.sleepStartMedianMin` = circular median of night-log start clocks in the window; `habitual.wakeMedianMin` = circular median of wake clocks; `habitual.midpointMeanMin` = midpoint mean; `habitual.nights` = night logs used; null when fewer than 3 night logs. The Rhythm Clock screen renders this as "Your rhythm now" beside "Your target rhythm" (target bedtime, wake anchor, target midpoint). Habitual values never auto-change the profile schedule.
- `sufficient = candidateDates >= 4 && nightsLogged >= 3`. `nightsInWindow` = number of window dates (7) for display; `nightsLogged` = night logs in window; `napsLogged` = nap logs in window.

Returned `RegularitySummary` shape: `{ windowStart, windowEnd, nightsLogged, nightsInWindow, napsLogged, sri, regularityScore, band, wakeSdMin, midpointMeanMin, midpointSdMin, socialJetlagMin, durationMeanMin, durationMeanDeltaMin, adherencePct, streak: { logging, anchor }, habitual, sufficient }` plus optional `previous` deltas used by the report builder.

### 5.4 Patterns (`domain/patterns.ts`)

Evaluate over the last 7 local dates ending today (inclusive). For each kind keep one card (the most recent trigger) and include a count in the evidence where noted. Split nights by wake date; compare sleep start clock to the **7-night median sleep start** (all nights in window; need >= 4 nights for median-based rules).

| kind | rule | severity | suggestion | experiment |
|---|---|---|---|---|
| `short_night` | latest night `asleepMin < 360` | notice | "Protect your window tonight if you can, and keep your wake anchor." | `consistent_bed_window` |
| `short_sleep_streak` | 2 consecutive nights `asleepMin < 390` | flag | "Two short nights in a row. Make lights-out the focus for the next few nights." | `anchor_wake` |
| `long_night` | latest night `asleepMin > 600` | info | "A long night after short sleep is normal. If this repeats for weeks, mention it to a clinician." | null |
| `late_onset` | night start clock differs from median by > 120 min; 1 occurrence = info, >= 2 = notice | info/notice | "Pick a lights-out alarm 15 minutes before your target bedtime." | `consistent_bed_window` |
| `wake_drift` | wake clock differs from anchor by > 90 min; 1 = info, >= 2 = notice | info/notice | "Aim to be awake within 30 minutes of your anchor, including weekends." | `anchor_wake` |
| `late_caffeine` | caffeine event between `sleepStart - 9h` and `sleepStart` on a day with a night log; 1 = info, >= 2 = notice | info/notice | "Move your last caffeine earlier, ideally before your calculated cutoff." | `caffeine_cutoff` |
| `evening_alcohol` | alcohol event within 3h before `sleepStart`; 1 = info, >= 2 = notice | info/notice | "Keep alcohol at least 3 hours from bedtime. It suppresses REM early in the night." | `alcohol_free` |
| `late_nap` | nap with `0 < circularDiffMin(targetBedtimeMin, napEndClock) <= 240` or nap longer than 30 min ending within 6h of target bedtime | notice | "Keep naps short, or finish a full cycle at least 4 hours before bedtime." | `nap_guardrail` |
| `long_nap` | nap duration >= 60 min and nap start clock >= 14:00 | info | "Long afternoon naps can make bedtime harder. Try a 20-minute reset." | `nap_guardrail` |
| `missing_logs` | in the last 3 local dates, >= 2 dates have no sleep log (only after onboarding is complete and >= 2 days have passed) | info | "Log when you wake up, even after a rough night. It keeps your baseline accurate." | null |
| `weekend_shift` | >= 2 weekend nights and >= 2 weekday nights; weekend mean midpoint vs weekday mean midpoint >= 60 min | notice | "Keep your wake anchor within 30 minutes on weekends." | `anchor_wake` |
| `shift_pattern` | >= 3 nights in window with start clock after 00:00 or more than 90 min later than target bedtime | info | "If your schedule allows, set an anchor wake time and keep bedtime close to your window." | `anchor_wake` |

Evidence strings are assembled from real numbers, e.g. `"3 of the last 7 nights started more than 2 hours after your 7-night median of 11:40 pm."` Copy templates live in `catalog.ts`.

**Feedback:** `dismissed` hides that kind for 14 days from `feedback.localDate`; `confirmed` keeps it in the list with `confirmed: true` (UI collapses it to one line). Sort: severity `flag > notice > info`, then most recent date desc. Calm returns `[]` when nothing triggers.

`Pattern` shape: `{ kind, severity, title, evidence, suggestion, date: ISODate, count: number, experimentKey: ExperimentKey | null, confirmed: boolean }`.

### 5.5 REM-support score (`domain/remPlan.ts`)

Window = last 7 local dates. Requires at least 3 night logs; otherwise `score: null` and confidence `'provisional'`. `confidence = 'personalized'` when at least 7 nights are logged in the last 14 local dates, else `'provisional'`.

Parts (each 0 to 100):

1. **Duration (weight 0.30):** `mean = durationMeanMin`; `deficit = max(0, 420 - mean, mean - 540)`; `duration = clamp(100 - (deficit / 30) * 10, 0, 100)`.
2. **Regularity (weight 0.25):** `regularity = regularityScore` (clamp SRI to 0..100); if `sri` is null, neutral 60.
3. **Timing (weight 0.20):** target midpoint = circular mean of `targetBedtimeMin` and `wakeAnchorMin` computed on the continuous night. `midDiff = |circularDiffMin(midpointMeanMin, targetMidpointMin)|`; `midScore = midDiff <= 30 ? 100 : clamp(100 * (180 - midDiff) / 150, 0, 100)`; `anchorPct = share of nights waking within anchor ± 30`; `timing = 0.6 * midScore + 0.4 * anchorPct`. Neutral 60 if no midpoint data.
4. **Evening substances (weight 0.15):** qualifying night = a night log with a caffeine event in `[sleepStart - 9h, sleepStart]` or an alcohol event in `[sleepStart - 3h, sleepStart]`. `substances = clamp(100 - 25 * qualifyingNights, 0, 100)`. With no events logged, score is 100 (no logged exposure).
5. **Wind-down (weight 0.10):** if any active experiment in `['wind_down_30', 'cool_dark_quiet', 'earlier_meal']`, `windDown = 100 * doneCheckins / eligibleDays` over the last 7 days and those experiments' active range; if none active, neutral 60.

`score = round(0.30*duration + 0.25*regularity + 0.20*timing + 0.15*substances + 0.10*windDown)`.

**Test vector:** mean 7h30 (450) -> 100; regularity score 74 -> 74; midpoint diff 20 -> midScore 100; anchor adherence 5/7 = 71.43 -> timing = 60 + 28.57 = 88.57; one qualifying substance night -> 75; no wind-down experiment -> 60. Score = 30 + 18.5 + 17.714 + 11.25 + 6 = 83.46 -> **83**.

### 5.6 Plan builder (`buildRemPlan`)

Inputs: profile, logs, events, experiments, checkins, feedback, now. Output:

```ts
type RemPlan = {
  confidence: 'provisional' | 'personalized';
  active: ExperimentWithProgress[];        // max 1 (one focus at a time)
  suggestions: ExperimentDef[];            // next up, not active
  library: ExperimentDef[];                // full catalogue, grouped in UI
  nextFocus: ExperimentDef | null;
  score: RemSupportScore;                  // score may be null
};
```

**Experiment catalogue (9 experiments + 1 always-on foundation):** full data in `domain/catalog.ts`; keys and sources:

| key | title | grade | source refs |
|---|---|---|---|
| `anchor_wake` | Anchor your wake time | B | R2, R3 |
| `morning_light` | Get light within an hour of waking | B | R4, R5 |
| `caffeine_cutoff` | Set a caffeine cutoff | B | R6 |
| `alcohol_free` | Keep alcohol away from bedtime | B | R7 |
| `wind_down_30` | Dim the last 30 minutes before bed | B | R5, R13 |
| `nap_guardrail` | Guard your naps | B | R9, R10 |
| `consistent_bed_window` | Lights out inside your window | B | R2, R3 |
| `cool_dark_quiet` | Cool, dark, quiet bedroom | C | R13 |
| `earlier_meal` | Finish dinner 3 hours before bed | C | R13 |
| (foundation) `seven_to_nine_hours` | Protect 7 to 9 hours of sleep opportunity | A | R1 |

`ExperimentKey` = the 9 experiment keys (foundation is not selectable as an experiment). Each definition: `{ key, title, grade, area: 'morning'|'day'|'evening'|'night', why, how(profile, now): string, sourceRefs, autoMeasured: boolean }`. `how` returns the exact instruction with computed times, e.g. caffeine cutoff `"No caffeine after 2:15 pm (9 hours before your 11:15 pm target bedtime)."` Auto-measured experiments derive today's done state from logs: `anchor_wake` (wake within ±30 of anchor), `consistent_bed_window` (start within [targetBedtime - 15, targetBedtime + 30]), `nap_guardrail` (no nap violates the late/long rules today). The rest use manual check-ins ("Done today" / "Not today").

**Selection priority** (`suggestNextExperiment`), evaluated in order, skipping experiments active, done in the last 21 days, or dismissed in the last 60 days:
1. `anchor_wake` if fewer than 4 logged nights OR wake SD > 30 min OR `wake_drift` or `weekend_shift` or `short_sleep_streak` pattern.
2. `consistent_bed_window` if bedtime adherence < 70% OR `late_onset` pattern.
3. `morning_light` if chronotype is `late` OR onboarding usual bedtime after 00:30 OR usual wake after 09:00; else if onboarding `screens_in_bed` or sleepiness `often` -> `wind_down_30`.
4. `caffeine_cutoff` if onboarding last caffeine time is within 9h of target bedtime OR caffeine cups >= 2 OR `late_caffeine` pattern.
5. `alcohol_free` if alcohol nights per week >= 2 OR `evening_alcohol` pattern.
6. `nap_guardrail` if `late_nap` or `long_nap` pattern.
7. `wind_down_30` if `screens_in_bed` habit or night quality mean <= 3.
8. `earlier_meal` if `late_meals` habit.
9. `morning_light` if not yet suggested and user has no other priority.
10. `cool_dark_quiet` fallback.

`buildRemPlan` returns at most 1 active experiment (one focus at a time; `MAX_ACTIVE = 1`), ordered by `startDate`. Starting an experiment: create row `status: 'active'`, `startDate = today local`, `endDate = startDate + 6 days`. On the day after `endDate`, the first plan build or report build marks it `done`. "Remove from plan" sets `status: 'dismissed'` (never deletes history) after confirmation, so reports can reference past outcomes.

### 5.7 Weekly report (`domain/weeklyReport.ts`)

`latestCompleteWeek(now, tz)`: find the most recent Monday 00:00 local whose Sunday 23:59 is before now; return `{ weekStart: monday ISO date, weekEnd: sunday ISO date }`. On a Monday, this is the week that just ended.

Report generation runs client-side in the data layer: when reports are loaded and `latestCompleteWeek` has no stored report and the user has completed onboarding, build and store it. Logs are attributed by `localDate` within `[weekStart, weekEnd]`; the SRI for the report is computed over exactly those 7 calendar dates (covered-date rules still apply).

`ReportPayload`:

```ts
type ReportPayload = {
  weekStart: ISODate; weekEnd: ISODate; generatedAt: ISODateTime;
  dataQuality: 'good' | 'partial' | 'baseline';     // >=6 nights, 4-5 nights, <4 nights
  nightsLogged: number; napsLogged: number;
  duration: { meanMin: number | null; nights7hPlus: number; deltaMin: number | null };
  regularity: { sri: number | null; score: number | null; band: Band; wakeSdMin: number | null;
                midpointMeanMin: number | null; socialJetlagMin: number | null;
                deltaScore: number | null; deltaDurationMin: number | null };
  remSupport: { score: number | null; delta: number | null;
                parts: { duration: number; regularity: number; timing: number; substances: number; windDown: number } | null };
  nightly: Array<{ localDate: ISODate; asleepMin: number | null; onWindow: boolean | null }>; // 7 entries, null for missing
  patterns: Pattern[];                               // max 2, flag/notice first
  experiments: Array<{ key: ExperimentKey; title: string; adherencePct: number | null;
                       verdict: 'stuck-with-it' | 'partly' | 'not-enough-data'; note: string }>;
  nextFocus: ExperimentKey | null;
  companion: { state: CompanionState; headline: string; body: string };
};
```

Rules:
- `baseline` when fewer than 4 night logs: include only counts, duration if any, `nextFocus` (anchor_wake first), companion headline "Building your baseline", and null metrics. Never fabricate numbers.
- Experiment outcomes for experiments overlapping the week (active days within the week): eligible days = active days with a log (auto experiments) or active days to date (manual); `adherencePct = done / eligible * 100` (auto: count days where the rule held / logged days). Verdict: `not-enough-data` if eligible < 4; `stuck-with-it` if adherence >= 70; else `partly`. `note` uses association language: if duration delta from previous week exists and the experiment was active, `"Average sleep was ${abs(delta)} minutes ${delta >= 0 ? 'longer' : 'shorter'} than the week before."`; otherwise `"Keep going for another week to see a pattern."` Never "caused".
- `delta` fields compare with the stored previous report's payload when it exists, else with the recomputed previous week from logs when that week has >= 4 nights.
- `companion` is produced by `companionPresence` with report context: headline picks deterministic template based on score delta and nights in window; body is one sentence.
- Report id = `report_${weekStart}` (client UUID not needed; unique per user and weekStart). Snapshots are immutable after creation; editing logs later does not regenerate a stored report.

### 5.8 Companion (`domain/companion.ts`)

State priority (first match wins):
1. `concerned` when `profile.flags.length > 0` and `flagsAcknowledgedAt` is null.
2. `cheering` when an unread report exists (line uses the report headline).
3. `concerned` when the newest pattern in the last 24h has severity `flag`.
4. `cheering` when today's night log is complete and on-window, or at least one experiment is active and every active experiment is checked in for today.
5. `calm` when today's night log is complete but off-window.
6. `sleepy` when local clock is within 90 minutes before `targetBedtimeMin` or between `targetBedtimeMin` and `wakeAnchorMin`.
7. `bright` when local clock is within 4 hours after `wakeAnchorMin`.
8. `calm` otherwise.
`thinking` is set by the UI only while report generation or backup import/export is in flight (max 2 seconds before falling back).

Line selection: `index = fnv1aHash(`${localDateOf(now, tz)}|${state}`) % lines.length` using the state's array in `COMPANION_LINES`. Stable within a day; no `Math.random()`. `companionPresence` returns `{ state, line, reportLine? }`, never throws.

---

## 6. Data, storage, and backups

There is no backend. IndexedDB in the current browser is the single source of truth. One profile, no accounts, and nothing user-specific is transmitted.

### 6.1 Local database (Dexie, `src/data/db.ts`)

```ts
db.version(1).stores({
  profile: 'id',                       // one row: { id: 'local', ...Profile }
  sleepLogs: 'id, localDate, updatedAt',
  dayEvents: 'id, localDate, updatedAt',
  experiments: 'id, key, status, updatedAt',
  checkins: 'id, experimentId, localDate, updatedAt',
  patternFeedback: 'id, kind, localDate, updatedAt',
  reports: 'id, weekStart, updatedAt',
  meta: 'key',                         // openSession, lastBackupAt, backupReminderSnoozedUntil,
                                       // lastReadReportWeek, installCardDismissed, schemaVersion
});
```

- Rows are stored exactly as the camelCase domain types (section 4), with `deletedAt` tombstones on `sleepLogs` and `dayEvents`. `SomniaStore` filters tombstones out of every query.
- `DexieStore` implements every method of `SomniaStore`; `MemoryStore` implements the same interface with Maps for tests. `StorageError` wraps quota or unknown failures so the UI can show the DESIGN 6.2 copy.
- Startup: open the DB, call `navigator.storage.persist?.()` (ignore the result), run Dexie upgrades, read the profile; if none, route to `/welcome`.
- Multi-tab: Dexie live queries keep tabs in sync through IndexedDB; no extra BroadcastChannel code is needed.
- Storage estimate: `navigator.storage?.estimate?.()` is used only to show a warning in You when remaining quota is below 5 MB ("This browser is low on free storage. Export a backup file soon."). Never block writes.
- `meta.openSession = { startedAt: ISODateTime, timezone: Tz } | null` holds an in-progress "Going to sleep now" session. On "I'm awake", create the `SleepLog` with `sleepStart = openSession.startedAt`, `wakeTime = now`, `localDate = localDateOf(now, tz)`, and clear the key.
- `meta.lastBackupAt` is set on every successful JSON backup export. `meta.lastReadReportWeek` drives the unread dot. `meta.schemaVersion = 1` matches the backup file. `meta.backupReminderSnoozedUntil` hides the reminder card for 3 days.

### 6.2 Backup, import, and merge (`data/backup.ts`)

**File format** (JSON, UTF-8, filename `somnia-backup-YYYY-MM-DD.json`):

```ts
type BackupFile = {
  app: 'somnia';
  schemaVersion: 1;
  exportedAt: ISODateTime;
  data: {
    profile: Profile;
    sleepLogs: SleepLog[];
    dayEvents: DayEvent[];
    experiments: Experiment[];
    checkins: ExperimentCheckin[];
    patternFeedback: PatternFeedback[];
    reports: WeeklyReportRow[];
    meta: Pick<Meta, 'lastBackupAt' | 'lastReadReportWeek' | 'installCardDismissed'>;
  };
};
```

Rules:
- Export includes all rows including tombstones (`deletedAt`), so deletes survive a restore. `openSession` is not exported.
- `parseBackup(text)` validates with zod: `app === 'somnia'`; `schemaVersion === 1` (a higher version returns "from a newer version"); every table is an array; field types and string length bounds match section 4; `wakeTime > sleepStart`; unique ids within each table. Return `{ ok: true, summary }` with counts, or `{ ok: false, code: 'invalid' | 'newer-version', message }` using the DESIGN 10.3 copy. Reject files over 20 MB.
- `applyBackup(file, 'replace')` runs inside one Dexie transaction: clear the seven data tables, write every row from the file, preserve `lastReadReportWeek` and `lastBackupAt` from the file, then reload app state. The import dialog confirms and offers "Export backup first".
- `applyBackup(file, 'merge')` runs inside one transaction. For each table, upsert a record only when its id is missing locally OR `incoming.updatedAt > existing.updatedAt` (ISO string comparison). Never hard-delete existing rows during a merge; a newer tombstone wins like any other update. `profile` uses the same rule; if the incoming profile is newer and has `onboardingCompletedAt`, it replaces the local profile. Return `{ added, updated, skipped }` and show "Import complete. 42 records added, 7 updated."
- The import dialog explains that merge never removes existing data and replace wipes this device's data. Both confirm before applying. Entry point: You → Device storage.
- Backups are the only way to move data between phone and laptop. The You storage block says so; there is no automatic sync.

### 6.3 Backup reminder and delete

- After the first night is logged, and whenever `now - lastBackupAt >= 7 days` with at least one log newer than `lastBackupAt`, Today shows a dismissible inline card above the fold: "Back up your data to a file. Everything stays on this device." Actions: "Export backup" and "Later" (snoozes 3 days). If `lastBackupAt` is null, You shows "Last backup: No backup yet".
- **Delete all data** (You → Data): confirm dialog requires typing `DELETE` and offers "Export backup first". On confirm, inside one transaction clear every table and delete the database, remove `somnia.*` keys from `localStorage`, delete caches with `caches.keys()` and unregister service worker registrations in scope, then navigate to the base-path `/welcome` with a full reload. Test on Chromium and WebKit.
- **Timezone change:** on app start, compare `Intl.DateTimeFormat().resolvedOptions().timeZone` with `profile.timezone`. If different and onboarding is complete, update `profile.timezone` and `updatedAt`, and show the dismissible Today notice from DESIGN 6.2. Logs keep their stored `timezone` and `localDate`.

### 6.4 CSV export, JSON export, ICS

- **CSV export:** downloads `somnia-sleep-logs.csv` and `somnia-events.csv` (UTF-8 with BOM for Excel), quoting fields properly. Sleep log columns: `id,kind,sleep_start_iso,wake_time_iso,sleep_start_local,wake_time_local,timezone,local_date,duration_min,asleep_est_min,quality,awakenings,note`. Events columns: `id,type,occurred_at_iso,occurred_at_local,timezone,local_date,amount,note`. Exclude tombstones. Local times are formatted with the log's stored timezone.
- **JSON backup export** is section 6.2.
- **ICS (`data/ics.ts`):** `buildScheduleIcs({ profile, startDate, nights = 7 })` emits three VEVENTs per night: "Somnia wind-down" at `targetBedtime - 30m` for 30 minutes, "Somnia lights out" at `targetBedtime` for 15 minutes, and "Somnia wake anchor" at `wakeAnchor` for 15 minutes the next morning. Use UTC `DTSTART`/`DTEND` with `Z`, stable `UID` = `somnia-<localDate>-<type>@somnia.app`, `DTSTAMP` = now in UTC, `SUMMARY` and `DESCRIPTION` plain text with CRLF and line folding. The planner "Add to calendar" builds a single VEVENT for the chosen option with its own stable UID. Tests assert the 3 pm full-cycle event starts 15:00 and ends 16:45 local (converted to UTC in the file).

---

## 7. Routes and screens implementation map

All feature routes live under `AppShell` and require `profile.onboardingCompletedAt`. Icons are Lucide.

| Route | Feature module | Key domain/hook calls | Notes |
|---|---|---|---|
| `/welcome` | `features/onboarding` | `resolveNextLocal`, `formatClock`, `zod` schema, `catalog.ONBOARDING`, `backup.parseBackup/applyBackup` | 6 steps from DESIGN 6.1; saves the profile on finish (experiment rows are only persisted once the user starts one; suggestions are derived); CTA "Start using Somnia"; "Import a backup file" secondary link runs replace-import and continues to `/today` on success |
| `/today` | `features/today` | `buildRemPlan`, `detectPatterns`, `companionPresence`, `isNightOnWindow` | ADHD-simplified: header date + one greeting; slim backup banner and slim report row only when relevant; single column max-w-[720px] centered: companion card, Tonight card, This week's focus (one active focus or the top suggestion with "Start this plan", plus an **Open your REM plan** button that navigates to `/plan`). No More plans card, no Consistency mini, no Insight card, no separate empty-state box. Footer with the short disclaimer (Today only). Quick log session stored in `meta` (`openSession`) until completed into a `SleepLog`. |
| `/plan` | `features/plan` | `buildRemPlan`, `scoreRemSupport`, `catalog.EXPERIMENTS` | Secondary screen (not in the tab bar; reached from Today's **Open your REM plan** button). **Return to homepage** button to `/today`. Sections: What supports REM (collapsed), What shifts your clock (3 cards moved from Clock), This week's focus (max 1 active; Add to my plan when none), **More plans you can add** (visible compact list with Add to plan, disabled while a focus is active), Recommendation library (collapsed, 9 plans). Check-in writes `ExperimentCheckin`; "Done today" reversible via toast; evidence links to `/you/evidence#ref-id`. |
| `/planner` | `features/planner` | `planSleep`, `PageTour` (`planner`) | First open shows the 3-step Planner tour once (Back/Next/Skip/Got it; localStorage `somnia.tour.planner`). Sleep at / wake at, intent chips, 150ms debounce, `aria-live` result, chips "Now" / "In 1 hour", one recommended result card visible; secondary options, daytime main-sleep line, and notes behind "Show other options"; "Add to calendar" via `ics.ts`; no footer disclaimer |
| `/rhythm` (layout) | `features/rhythm/RhythmLayout` | `PageTour` (`rhythm`) | First open of any Rhythm route shows the 3-step Rhythm tour once (localStorage `somnia.tour.rhythm`); segments: Clock, Progress, Patterns, Reports; markers: morning light `[anchor, anchor+60]`, melatonin rise `targetBedtime - 120`, core temp low `anchor - 120`, alertness rise `anchor`; all labeled "estimated from your schedule" |
| `/rhythm/progress` (alias `/rhythm/consistency`) | `features/rhythm/Consistency` | `summarizeRegularity` | Two key stats visible (wake-time spread, sleep midpoint); other stats in "More stats" disclosure; NightTimingChart, LoggingHeatStrip, 8-week TrendLine from reports, "How this works" disclosure |
| `/rhythm/patterns` | `features/rhythm/Patterns` | `detectPatterns`, `patternFeedback` writes | Feed max 5 then "Show older"; event journal + sheet; patterns need >= 4 nights |
| `/rhythm/reports` | `features/reports/Archive` | stored `WeeklyReportRow[]` | Unread dot via `meta.lastReadReportWeek`; empty state with count |
| `/rhythm/reports/:weekStart` | `features/reports/Detail` | stored payload only (no recompute) | "Copy summary" builds plain text; chart from `nightly` |
| `/you` | `features/you` | profile updates, companion name, `backup.ts`, `exportIos`, `ics.ts` | Sections per DESIGN 6.9; anchor edit previews the new window before Save; Backup and data block shows last backup date, export/import, calendar/CSV exports, **Reset app and replay onboarding** (confirm sheet → wipe → `/welcome`) and Delete all data; `/?reset=1` also resets |
| `/you/evidence` | `features/you/Evidence` | `catalog.REFERENCES`, grades | Anchors `#ref-r1` ... `#ref-r18` |
| `/you/privacy` | `features/you/Privacy` | static | Plain-language policy per USER_DECISIONS 5.9 |
| `*` | `features/NotFound` | n/a | Friendly 404 with "Go to Today" |

**Rhythm segments:** a shared layout component renders the h1, subline, and segmented control; the active segment derives from the pathname. Tabs are links (`role` not needed beyond `<nav aria-label="Rhythm views">` with `aria-current="page"`).

**Today "tonight's window":** compute target wake = `resolveNextLocal(wakeAnchorMin, tz, now)`; if the resulting wake is more than 24h away because the anchor already passed today, it is tomorrow's anchor (correct). Window opens at `targetBedtimeMin` and closes 30 minutes later relative to that wake. If `now` is between the window close and wake, show the "Your window is open" state only until `targetBedtime + 60m`; after that show "Window closed. Wake at {anchor}" with a gentle, non-scolding line.

**Open session recovery:** if `meta.openSession` is older than 16 hours, Today shows an inline notice ("You started a sleep log 2 days ago. Finish or discard it.") with "Finish log" (prefills start, wake = now, opens the log sheet) and "Discard". Never auto-create a log.

**Planner state:** mode, time (`ClockMin`), intent are in local component state and mirrored to URL query (`?mode=sleepAt&t=15:00&intent=auto`) so back/refresh preserves the result. The time field wrapper enforces explicit AM/PM; bare numbers are rejected with the inline error copy from DESIGN 10.3. Result options render from `PlannerResult`; the "Main sleep" override re-calls `planSleep` with `intent: 'main'`.

**Reports job:** in `useSomniaData`, after logs/profile load, call `ensureLatestReport` from `data/reportJob.ts`. It checks `latestCompleteWeek`, checks for an existing row with id `report_${weekStart}`, builds and stores the snapshot in a microtask, and marks it unread via `meta.lastReadReportWeek`. Guard against duplicate generation with an in-flight flag in the module; the deterministic id makes a repeat write idempotent.

---

## 8. Content catalogue

Everything in this section is data in `src/domain/catalog.ts` with a `CATALOG_REVIEWED_ON` date string and a unit test that all referenced refs exist.

### 8.1 Onboarding options

- Latency chips: `<10` -> 5 min, `10-20` -> 15, `20-40` -> 30, `40+` -> 45.
- Sleep need chips: 7, 7.5, 8, 8.5, 9 hours (420..540 step 30); `preferredCycles = sleepNeedMin >= 510 ? 6 : 5`.
- Caffeine last cup is a time; caffeine cups `0, 1, 2, 3+`.
- Alcohol nights per week `0..7`.
- Habits chips: screens in bed, late meals, rotating shifts, none (exclusive).
- Sleepiness: rarely / sometimes / often. Driving or working sleepiness: no / yes. Snoring or gasping: no / yes / not sure. Breathing pauses: no / yes / not sure.
- Flags: `frequent_sleepiness` if sleepiness is `often`; `sleepy_driving_working` if yes; `snoring_gasping` if snoring is `yes` or `unsure`; `breathing_pauses` if pauses is `yes` or `unsure`.
- Under-18 age band: block step 1 with the exact copy in 8.5 and do not continue onboarding.
- Chronotype heuristic (stored, not measured): `late` if midpoint of usual bedtime and usual wake is later than 04:30; `early` if earlier than 02:00; else `intermediate`.

### 8.2 Experiment definitions

Each definition has `why` (max 2 sentences), `how(profile, now)`, `grade`, `area`, `sourceRefs`, `autoMeasured`. Exact `why` copy:

| key | why | how (template) |
|---|---|---|
| `anchor_wake` | "Waking at the same time keeps your body clock anchored. It matters more than a perfect bedtime." | "Be awake within 30 minutes of {wakeAnchor} every day for 7 days, including weekends." |
| `morning_light` | "Morning light is the strongest signal for setting your clock earlier and more steadily." | "Get 10 to 20 minutes of outdoor light within an hour of waking. A 10,000 lux lamp is a fallback." |
| `caffeine_cutoff` | "Caffeine six hours before bed still measurably reduces sleep. Nine hours is a safer margin for most people." | "No caffeine after {cutoff}, which is 9 hours before your {targetBedtime} target bedtime." |
| `alcohol_free` | "Alcohol suppresses REM in the first half of the night and fragments sleep later on." | "Keep alcohol at least 3 hours from bedtime, and aim for 4 alcohol-free nights this week." |
| `wind_down_30` | "Dim light and fewer alerts in the last half hour help melatonin rise on time." | "Dim the lights and step away from bright screens 30 minutes before {targetBedtime}." |
| `nap_guardrail` | "Late or long naps can take the pressure out of bedtime and push your rhythm later." | "Keep naps to 20 minutes, or finish a full cycle at least 4 hours before {targetBedtime}." |
| `consistent_bed_window` | "A steady lights-out time works with a steady wake time to tighten your whole rhythm." | "Start winding down so lights go out between {bedWindowStart} and {bedWindowEnd}." |
| `cool_dark_quiet` | "A cool, dark, quiet room supports the drop in core temperature that comes with sleep." | "Aim for 17 to 19 C (63 to 66 F), block outside light, and reduce noise." |
| `earlier_meal` | "Late heavy meals can disturb sleep and make bedtime less settled." | "Finish your main meal at least 3 hours before {targetBedtime}." |

`cutoff = formatClock(wrap(targetBedtimeMin - 540))`; `bedWindowStart = targetBedtimeMin`, `bedWindowEnd = targetBedtimeMin + 30`.

### 8.3 Clinical flag copy and disclaimers (exact strings)

- Flag card title: `Worth a clinician visit`
- Flag card body: `Some of your answers are worth mentioning to a doctor or sleep clinician. Somnia can't diagnose sleep apnea or other conditions, and these problems are treatable.`
- Flag card actions: `I've talked to a clinician` (sets `flagsAcknowledgedAt`, hides after reload, companion returns to calm) and `Keep visible`.
- Short disclaimer (Today footer only; About/Evidence/Privacy keep their own explanatory limits copy): `Somnia is an educational sleep-rhythm tool. It is not a medical device and does not diagnose or treat any condition.` + ` Talk to a clinician about persistent sleep problems.`
- Under-18 block: `Somnia is designed for adults 18 and over. Sleep needs and schedules change a lot in younger years, so please talk with a parent, school nurse, or clinician instead.`
- Insomnia note (in Evidence and Plan explainer): `If you have trouble falling or staying asleep most nights for more than three months, CBT-I (cognitive behavioral therapy for insomnia) is the first-line treatment. Talk to a clinician; Somnia can support your routine alongside it.`

### 8.4 Companion line arrays (exact strings)

Use the lines in DESIGN.md 10.4 as `COMPANION_LINES`. Every state must have at least 2 calm/bright/sleepy lines, 3 cheering, 2 concerned, 1 thinking. No line contains a hard-coded companion name; `companionDisplayName(profile)` returns `profile.companionName?.trim() || 'your cloud'` and is used only in headings and labels ("<Name> today" or "Your cloud today"). User-entered names are trimmed, max 24 characters, rendered as text, and rejected if empty after trimming (the field then saves `null`). Report headlines (deterministic by delta bucket in `domain/weeklyReport.ts`):
- score delta >= +5: `"Your rhythm got steadier this week."`
- score delta <= -5: `"A wobbly week. One change is enough."`
- otherwise: `"Your week held fairly steady."`
- baseline: `"Building your baseline."`
Body templates:
- good quality: `"You logged {n} of 7 nights. Your sleep midpoint was {time}."`
- partial: `"{n} of 7 nights logged. Treat this report as a sketch."`
- baseline: `"Log {remaining} more nights to unlock your full report."`

### 8.5 References (for `/you/evidence`)

- **R1** Watson NF, Badr MS, Belenky G, et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the American Academy of Sleep Medicine and Sleep Research Society. *J Clin Sleep Med.* 2015;11(8):931-952.
- **R2** Phillips AJK, Clerx WM, O'Brien CS, et al. Irregular sleep/wake patterns are associated with poorer academic performance and delayed circadian and sleep/wake timing. *Sci Rep.* 2017;7:3216.
- **R3** Lunsford-Avery JR, Engelhard MM, Navar AM, Kollins SH. Validation of the Sleep Regularity Index in older adults and associations with cardiometabolic risk. *Sci Rep.* 2018;8:14179.
- **R4** Wright KP Jr, McHill AW, Birks BR, Griffin BR, Rusterholz T, Chinoy ED. Entrainment of the human circadian clock to the natural light-dark cycle. *Curr Biol.* 2013;23(16):1554-1558.
- **R5** Chang AM, Aeschbach D, Duffy JF, Czeisler CA. Evening use of light-emitting eReaders negatively affects sleep, circadian timing, and next-morning alertness. *Proc Natl Acad Sci USA.* 2015;112(4):1232-1237.
- **R6** Drake C, Roehrs T, Shambroom J, Roth T. Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. *J Clin Sleep Med.* 2013;9(11):1195-1200.
- **R7** Ebrahim IO, Shapiro CM, Williams AJ, Fenwick PB. Alcohol and sleep I: effects on normal sleep. *Alcohol Clin Exp Res.* 2013;37(4):539-549.
- **R8** Mednick S, Nakayama K, Stickgold R. Sleep-dependent learning: a nap is as good as a night. *Nat Neurosci.* 2003;6(7):697-698.
- **R9** Brooks A, Lack L. A brief afternoon nap following nocturnal sleep restriction: which nap duration is most recuperative? *Sleep.* 2006;29(6):831-840.
- **R10** Milner CE, Cote KA. Benefits of napping in healthy adults: impact of nap length, time of day, age, and experience with napping. *J Sleep Res.* 2009;18(2):272-281.
- **R11** Tassi P, Muzet A. Sleep inertia. *Sleep Med Rev.* 2000;4(4):341-353.
- **R12** Edinger JD, Arnedt JT, Bertisch SM, et al. Behavioral and psychological treatments for chronic insomnia disorder in adults: an AASM systematic review, meta-analysis, and clinical practice guideline. *J Clin Sleep Med.* 2021;17(2):255-262.
- **R13** Irish LA, Kline CE, Gunn HE, Buysse DJ, Hall MH. The role of sleep hygiene in promoting public health: A review of empirical evidence. *Sleep Med Rev.* 2015;22:23-36.
- **R14** Carskadon MA, Dement WC. Normal human sleep: an overview. In: Kryger MH, Roth T, Dement WC, eds. *Principles and Practice of Sleep Medicine.* Elsevier.
- **R15** Buysse DJ, Reynolds CF 3rd, Monk TH, Berman SR, Kupfer DJ. The Pittsburgh Sleep Quality Index: a new instrument for psychiatric practice and research. *Psychiatry Res.* 1989;28(2):193-213.
- **R16** Johns MW. A new method for measuring daytime sleepiness: the Epworth Sleepiness Scale. *Sleep.* 1991;14(6):540-545.
- **R17** Roenneberg T, Allebrandt KV, Merrow M, Vetter C. Social jetlag and obesity. *Curr Biol.* 2012;22(10):939-943.
- **R18** Åkerstedt T, Gillberg M. Subjective and objective sleepiness in the active individual. *Int J Neurosci.* 1981;52(1-2):29-37.

Grade rationale shown on the Evidence page: A = guideline or strong consensus; B = moderate evidence from controlled trials or consistent observational studies; C = plausible with limited evidence. State: "No grade here is a promise of a specific result. Individual responses vary."

---

## 9. PWA, offline, theme, platform, and GitHub Pages

- **Base path:** `vite.config.ts` sets `base: process.env.VITE_BASE_PATH || '/'`. For GitHub Pages the build uses `VITE_BASE_PATH=/somnia/` (repo name assumed to be `somnia`). Use `import.meta.env.BASE_URL` to prefix manifest `start_url`, `scope`, icon paths, the router `basename`, the service worker navigate fallback, and font preload URLs. Dev and tests run with base `/`.
- **Manifest:** name Somnia, short_name Somnia, description "Sleep in step with your body.", start_url base-prefixed `today`, scope base, display `standalone`, background_color `#08080d`, theme_color `#08080d`, icons 192, 512, and maskable 512 (safe zone 80%), plus `apple-touch-icon`. Theme color never changes.
- **Service worker (Workbox via vite-plugin-pwa):** precache the app shell, hashed assets, and self-hosted fonts; navigation fallback to the base-prefixed `index.html`. No external runtime caching exists because there are no external requests. Update flow: `registerType: 'prompt'`, bottom toast "A new version is ready. Reload" with a reload action.
- **Offline behavior:** every read and write hits Dexie; onboarding, planner, consistency, plan, patterns, reports, companion, backup export, and backup import all work offline. The Today chip always reads "Saved on this device" with a check icon. There are no sync, sign-in, or cloud states anywhere in the UI.
- **Dark-only theme:** `<html lang="en" data-theme="dark" style="color-scheme: dark; background-color: #08080d">` (lavender-tinted near-black); `<meta name="theme-color" content="#08080d">`. No `theme-boot.js`, no `ThemeProvider`, no `themePref`, and no `prefers-color-scheme` CSS. `ui/tokens.css` declares the DESIGN 2.1 tokens on `:root` and nothing else. Tailwind's `@theme` block maps color utilities to `var(--token)`; components never use raw hex.
- **CSP (meta tag, since GitHub Pages sets no response headers):** in `index.html`: `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'">` and `<meta name="referrer" content="strict-origin-when-cross-origin">`. `'unsafe-inline'` is required for the inline `style` attribute on `<html>` and React inline style props; `script-src 'self'` stays strict (Vite emits external module scripts; no inline scripts). Verify zero CSP violations in the browser console during M7. There are no third-party origins.
- **GitHub Pages SPA fallback:** `scripts/make-404.mjs` (run in `postbuild`) copies `dist/index.html` to `dist/404.html`. Pages serves that file for deep links like `/somnia/rhythm/progress`, the SPA boots, and React Router resolves the path with `basename={import.meta.env.BASE_URL}`. `scripts/verify-pages-build.mjs` starts a tiny static server that emulates Pages (serves `404.html` on unknown paths under `/somnia/`), fetches `/somnia/today`, `/somnia/rhythm/progress`, and `/somnia/rhythm/consistency`, and asserts HTTP 200, the app shell HTML, and that asset URLs are prefixed `/somnia/`.
- **GitHub Pages workflow (prepared, deploy deferred):** `.github/workflows/deploy.yml` uses `actions/configure-pages`, `npm run build:pages`, `actions/upload-pages-artifact` (`path: dist`), and `actions/deploy-pages`, on `push` to `main` and `workflow_dispatch`. Do not create a remote, push, or publish; the user said we deploy later. The workflow file is inert until the repo is pushed to GitHub and Pages is set to GitHub Actions.
- **Repo name caveat:** if the GitHub repo is not named `somnia`, update the workflow `VITE_BASE_PATH`, the manifest base, and this doc. Also add a `.nojekyll` file to `public/` so Pages serves hashed assets as-is.
- **Fonts:** `@fontsource-variable/archivo`, `@fontsource-variable/bricolage-grotesque`, and `@fontsource/ibm-plex-mono/{400,500,600}.css` imported in `main.tsx`; Vite fingerprints and base-prefixes the woff2 files. Design tokens live in `src/ui/tokens.css` and are mapped through Tailwind v4 `@theme inline` in `src/index.css`.

---

## 10. Milestones and acceptance criteria

Build in order. Commit after each milestone; keep `npm run typecheck`, `npm run lint`, and `npm test` green.

**M0: Scaffold.** Vite + React + TS + Tailwind v4 + Router + PWA shell; dark-only token table from DESIGN 2.1 (`<html data-theme="dark" style="color-scheme: dark">`); fonts with base-prefixed preload; AppShell with 5-tab mobile and sidebar desktop; placeholder routes; `VITE_BASE_PATH` plumbing, `404.html` copy script, CSP meta tags, `.nojekyll`, prepared (inert) GitHub Pages workflow; ESLint/Prettier/Vitest/Playwright configs; CI script.
*Done when:* `npm run dev` shows the shell on 375px and 1280px in dark only, `npm run build` and `npm run build:pages` both succeed, the size report is recorded, and tests run.

**M1: Domain core.** All `domain/*` modules + unit tests, fully implemented, no UI. Catalogue with all copy and references.
*Done when:* the test vectors in section 11 pass, domain coverage >= 95% lines, and `domain/` has zero imports from React, Dexie, or browser storage.

**M2: Local data, onboarding, Today.** `SomniaStore` + Dexie + memory adapters; onboarding 6 steps with validation, draft autosave, flags, under-18 block, and the "Import a backup file" link; quick log session and log sheet; Today with the companion (states, lines, default "your cloud"), tonight's window, consistency mini, focus card, insight/flag card, backup reminder card; local profile; timezone change notice.
*Done when:* a fresh user can complete onboarding, log a night offline, reload and see the log; open-session recovery works; flags produce the clinician card; axe passes on onboarding and Today; 16px inputs on mobile; the app makes no network requests for user data.

**M3: Planner and Clock.** Planner screen both modes, URL sync, intent override, exact 3 pm rendering, DST notes, `.ics` export for an option; Rhythm clock dial with layer chips, markers list, "what shifts your clock" cards.
*Done when:* Playwright test types 3:00 pm and sees 4:45 pm primary and 3:20 pm secondary, switches to Main sleep and sees 9:15 pm / 10:45 pm / 12:15 am with the day-sleep caveat; wake-at 7:00 am sees 11:15 pm recommended; dial has text alternative; reduced motion leaves dial static.

**M4: Plan, experiments, companion engine.** `buildRemPlan`, Plan screen, library with evidence badges and expandable details, active limit and disabled reason, check-ins with Undo, auto-measured experiments, Evidence page with anchors and disclaimer; companion presence wired to real state everywhere; Report-ready placeholder not yet.
*Done when:* starting a third experiment is blocked; check-in persists offline and toggles back; evidence page anchors resolve; companion states match section 5.8 priority in component tests; default label "your cloud" and a custom name both render correctly.

**M5: Consistency, Patterns, Reports.** Consistency metrics and charts; Patterns feed with confirm/dismiss and event journal/sheet; weekly report generation, archive, detail, copy summary, unread state; 8-week trend after 2 reports.
*Done when:* with seeded data from 7 days, consistency score matches the domain test seed, charts have table alternatives and keyboard marks, report snapshot is created once and is not regenerated on log edits, baseline report copies are correct for < 4 nights.

**M6: Backup, PWA, settings, GitHub Pages prep.** `data/backup.ts` (export, parse/validate, replace, merge, counts), `data/reportJob.ts`; You screen (profile, companion name and live preview, schedule preview, device storage card with last backup date and export/import dialogs, calendar `.ics` download, CSV exports, delete-all flow); backup reminder card on Today; install card; service worker; `scripts/verify-pages-build.mjs`; prepared GitHub Pages workflow (not run).
*Done when:* export -> delete all -> import replace restores identical state; merge keeps newer `updatedAt` per record and reports added/updated counts; invalid and newer-version files show the exact errors; delete all wipes IndexedDB, localStorage, and caches and returns to `/welcome`; `.ics` and CSV downloads contain expected rows; the `/somnia/` production build serves deep links via `404.html`; Lighthouse PWA installability passes.

**M7: QA and handoff.** Full Playwright suite on mobile-chromium, mobile-webkit, desktop-chromium; axe scans on every route (dark only); keyboard pass; reduced-motion pass; Lighthouse mobile performance >= 90 and LCP < 2.0 s simulated; JS budget check; copy pass (no em dashes, no guilt, disclaimers present, no cloud/sync/account wording); verify zero CSP violations; dark screenshots at 375px and 1280px. Deployment is deferred: do not push or publish to GitHub Pages; hand over the built `dist/` and the prepared workflow.
*Done when:* all section 12 checks pass and a seeded local profile shows the complete journey on a real phone and laptop.

---

## 11. Testing plan

### 11.1 Unit tests (Vitest, `tests/unit/domain/*.test.ts`)

Required test vectors (assert exact values):

- **Planner V1 to V6 from section 5.2.** Use `now = new Date('2026-06-10T10:00:00Z')`, `tz = 'UTC'`, profile `{ wakeAnchorMin: 420, sleepLatencyMin: 15, sleepNeedMin: 480, preferredCycles: 5, targetBedtimeMin: 1395 }`; return times as ISO strings and `formatClock` labels. Also assert option order, `recommended`, caveat codes, `daytimeMain` entries, and that `3:00 pm` input with 12h format yields label "3:00 pm".
- **Planner DST (V6):** Europe/Berlin gap and overlap notes; assert normalized instants.
- **Planner intent override:** at 15:00 with `intent: 'main'`, result is main with `daytime_main_sleep`; at 23:15 with `intent: 'nap'`, result is nap.
- **SRI vectors from 5.3**, including the alternating sequence expected `61.90`, identical `100.00`, insufficient `< 4` -> null.
- **Regularity:** wake SD for wake times 07:00, 07:10, 06:50, 07:05 -> sample SD computed with circular unwrap; midpoint mean and social jetlag with a weekend-only seed; adherence window boundaries (start at targetBedtime - 15 inclusive, +30 inclusive; wake anchor ± 30 inclusive); streak behavior across midnight and missing today.
- **Patterns:** one seed per rule triggers the exact kind and severity; 2 occurrences escalate info -> notice; consecutive short nights set `short_sleep_streak` flag; dismissal hides for 13 days and returns on day 14; confirmed stays; feedback for another kind does not interfere.
- **Pattern thresholds at boundaries:** exactly 120 min drift does not trigger `late_onset`; 121 does. Exactly 90 min wake drift does not trigger; 91 does. Exactly 240 min before bedtime does not set `late_nap`.
- **REM score:** the vector in 5.5 gives 83 with parts `{duration: 100, regularity: 74, timing: 88.57, substances: 75, windDown: 60}` (allow rounding on parts to 2 decimals); fewer than 3 nights -> score null; 7 nights in last 14 -> personalized.
- **Plan builder:** priority picks `anchor_wake` for a brand-new user; no more than 1 active (one focus at a time); done within 21 days skipped; dismissed within 60 days skipped; `nextFocus` respects the same exclusions.
- **Weekly report:** week boundaries on Sunday/Monday and around timezone offsets (e.g., `Pacific/Auckland` Monday morning vs UTC Sunday); baseline payload for 3 nights; `dataQuality` thresholds; experiment verdict thresholds (3 eligible -> not-enough-data; 4 eligible at 75% -> stuck-with-it; 50% -> partly); deterministic snapshot for a seeded week (inline snapshot file).
- **Companion:** priority order table-driven test for every state; same localDate + state returns the same line across calls; `backgroundColor` irrelevant, no randomness.
- **Time:** `circularDiffMin` signs; circular median across midnight (23:50, 00:10 -> 00:00); `resolveNextLocal` shifts tomorrow when now equals the time; DST.
- **ICS:** 3 pm full-cycle event UTC conversion in `Europe/Berlin` summer and winter; CRLF and folding; stable UIDs.

### 11.2 Data and backup tests (Vitest + fake-indexeddb)

- Backup round trip: seed store -> `createBackup` -> stringify -> `parseBackup` -> `applyBackup(replace)` on an empty store -> every table deep-equals the seed (tombstones included, `openSession` excluded).
- Merge rules: a missing record is added; a newer incoming record wins; a newer local record is kept; a newer tombstone wins; merge never removes existing ids; `profile` follows the same rule only when onboarding is complete; counts `{added, updated, skipped}` are exact.
- Invalid files: malformed JSON, wrong `app`, `schemaVersion: 2` (code `newer-version`), duplicate ids, a log with `wakeTime <= sleepStart`, an over-length note, and a 21 MB file are all rejected with the DESIGN 10.3 copy; a failed import leaves the existing store unchanged (transaction rollback).
- `ensureLatestReport`: creates once for the latest complete week, is idempotent on a second call, skips an incomplete current week, stores a baseline payload under 4 nights, and marks unread via `lastReadReportWeek` behavior.
- `SomniaStore` contract suite runs against both `DexieStore` (fake-indexeddb) and `MemoryStore` with identical assertions; `StorageError` surfaces on simulated quota failure.
- Companion naming: `companionDisplayName` returns "your cloud" for `null`, `''`, and whitespace-only; returns the trimmed name otherwise; 24-character cap enforced at save.

### 11.3 Component tests (Vitest + Testing Library + fake-indexeddb)

- Onboarding validation, flag acknowledgment, under-18 block, draft resume.
- Log sheet: wake-before-start error, > 16h confirm, quality control accessible labels, save persists to Dexie, open session completion.
- Planner: bare "3" rejected with the exact error; AM/PM explicit; result live region announced via `aria-live`; intent chips; 3 pm output.
- Check-in toggle writes a checkin row and Undo removes/updates it; disabled third experiment reason text.
- Companion naming: with `companionName: null` or blank, headings and labels read "Your cloud"; with a name set (trimmed, max 24 chars), headings use it ("Nimbus today"); the line text stays name-free; whitespace-only names save as null. Each state renders the matching face variant class and the real adjacent line; SVG has `aria-hidden`.

### 11.4 End-to-end (Playwright)

Projects: `mobile-chromium` (Pixel 7), `mobile-webkit` (iPhone 13), `desktop-chromium` (1280×800). Seed helper: a dev/test-only module that writes a full 14-day fixture into IndexedDB via `page.evaluate` before load (fixture covers 7+ nights, events, one active experiment, one stored report). Do not expose seeding in production builds (`import.meta.env.DEV` gate or test-only route guarded by `VITE_TEST_SEED`).

Flow 1 (onboarding -> Today -> planner -> log): welcome, answer all steps with flags on step 5, see plan reveal, finish, see Today with clinician card and the companion labeled "your cloud"; open Planner, enter 3:00 pm, assert "4:45 pm" primary and "3:20 pm" secondary, Main sleep override shows 9:15 pm / 10:45 pm / 12:15 am with caveat; back to Today, "Going to sleep now" then "I'm awake" creates a log (mock time via `page.clock` if needed); reload and log persists.

Flow 2 (7-day seeded journey): seed fixture, open Consistency and assert the fixture's expected score and metric values; open Patterns and confirm one pattern, dismiss another, log an event; open Reports, open the latest report, assert headline and stats, copy summary (clipboard permission granted); open Plan, check in to an experiment; verify under 375px there is no horizontal overflow (`document.documentElement.scrollWidth <= innerWidth`).

Flow 3 (offline): seed, go offline (`context.setOffline(true)`), log a night, open Planner (works), reload (service worker serves shell and Dexie data), see "Saved on this device"; open Backup export while offline and confirm the download still works.

Flow 4 (accessibility): run `@axe-core/playwright` on every route (dark only), onboarding, and the open log sheet; zero serious/critical violations. Keyboard-only pass: skip link, Tab order, Escape closes sheet, focus returns to "Log sleep". Assert in every flow that no request leaves the app origin (Playwright `page.on('request')` filter) and that the console has zero CSP violations.

Flow 5 (backup, import, delete, all device-only): context A: seed fixture, set companion name, export JSON backup (capture download to a temp file); verify `meta.lastBackupAt` set and the "Last backup" line; delete all data (type DELETE), assert IndexedDB is empty and the app is at `/welcome`; choose "Import a backup file" on Welcome, pick the exported file, choose "Replace everything", and assert Today, Plan, Consistency, Patterns, Reports, and the companion name match the pre-delete state. Context B (fresh): import the same file with merge, then log a newer edit locally, import again with merge, and assert the newer `updatedAt` wins and counts are reported; import a corrupt file and an `schemaVersion: 2` file and assert the exact error copy from DESIGN 10.3.

### 11.5 Cross-browser and visual checks

- Chromium and WebKit for mobile flows; Chromium for desktop.
- Manual screenshot review at 375×812 and 1280×800 (dark only) for Today, Planner (3 pm), Plan, Rhythm Clock, Consistency, Report detail, Onboarding reveal.
- Test at 320px width for Today, Planner result, Report detail; test browser zoom at 200%.

---

## 12. Non-functional requirements

### 12.1 Performance budgets

- Initial JS (main route, gzipped): <= 180 KB. No backend, auth, or analytics SDK exists in the bundle.
- CSS gzipped <= 35 KB. Fonts: only two variable Latin woff2 files preloaded; total font payload <= 90 KB.
- LCP <= 2.0 s simulated mobile (Lighthouse 4G), CLS < 0.05, INP < 200 ms in local profile.
- Planner recalculation <= 50 ms; report generation <= 30 ms for 90 days of logs (it should only look at 14 days max plus stored reports).
- Route-level lazy loading for `/plan`, `/rhythm/*`, `/you/*`, `/welcome` optional.
- Lighthouse mobile Performance >= 90, Accessibility >= 95, Best Practices >= 95, PWA installable (or the current Lighthouse PWA audit equivalent).

### 12.2 Security and privacy

- Device-only: no accounts, no backend, no network requests carrying user data. Assert this in Playwright by recording all outgoing requests during E2E flows; only same-origin static assets and fonts may appear. No analytics, crash telemetry, or third-party scripts.
- Validate all timestamps and values on write: `wake > start`, duration <= 24h, string length bounds, enum membership, integer clock minutes. Use zod at form boundaries and in `parseBackup`; reject onboarding values outside catalog ranges.
- Render all user text (notes, display name, companion name) as React text, never `dangerouslySetInnerHTML`. Sanitize ICS text fields by stripping CR/LF from user values.
- Backup import: enforce the 20 MB size cap, strict schema validation, unique ids per table, unknown top-level keys ignored only if schema matches; never evaluate file content. Both replace and merge run in a single Dexie transaction so a failed import leaves the previous data intact.
- CSP meta tag per section 9 with `connect-src 'self'`, `object-src 'none'`, `script-src 'self'`; zero console violations in M7.
- Privacy limits stated in product copy (privacy page, About): data is stored unencrypted in IndexedDB; anyone with the unlocked device and browser profile can open Somnia; browser data clearing or eviction deletes everything not exported to a backup file; there is no remote recovery.
- Local-only data cannot be deleted server-side on request because no server copy exists; Delete all data is the only deletion path and must be tested on Chromium and WebKit.

### 12.3 Accessibility

- All pairs in DESIGN 2.1 meet documented ratios; add a unit test that parses `tokens.css` and re-computes the documented pairs (fails if a token drifts). Assert `tokens.css` contains no light-theme tokens.
- Zero serious/critical axe violations on all routes (single dark theme), including open sheets and import/delete dialogs.
- Full keyboard operation; visible focus; focus management on routes and dialogs; `aria-live` announcements per DESIGN section 8.
- Charts have `role="img"` labels and table alternatives; companion is decorative with real text adjacent.
- `prefers-reduced-motion` respected; no content gated on animation.
- Inputs 16px minimum on mobile; touch targets >= 44px.

### 12.4 Content and safety review gate

The user chose no external clinician review before launch (Q8 B). Record this as accepted risk: an **internal self-review** is required before handoff, not a clinical one. Check every item in `domain/catalog.ts` (experiment rationale, evidence grades, red-flag lines, disclaimers, companion lines, evidence page) against the citations in section 8.5 and record the self-review date in `CATALOG_REVIEWED_ON`. The About and privacy pages state that content was self-reviewed and not externally clinically reviewed. The build must not ship copy claiming REM measurement, diagnosis, treatment, clinical approval, or "hacking" sleep. Revisit an external clinical review if Somnia is ever offered publicly at scale.

---

## 13. Definition of done and final QA

A milestone is done only when its acceptance criteria and the relevant tests pass. The build is done when all of the following are checked:

- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` all green from a clean checkout.
- [ ] `domain/` is pure (no React, Dexie, browser storage, or `new Date()` in source) and has >= 95% line coverage.
- [ ] All test vectors in section 11 pass, including SRI 61.90, REM score 83, and the 3 pm planner outputs (4:45 pm primary, 3:20 pm secondary, 9:15 pm / 10:45 pm / 12:15 am main-sleep disclosure).
- [ ] Onboarding -> Today -> Planner -> Log -> Plan -> Consistency -> Patterns -> Report works end to end on mobile and desktop viewports, offline, with zero network requests carrying user data.
- [ ] Device-only storage: no account, sync, or cloud UI anywhere; "Saved on this device" appears on Today; companion defaults to "your cloud" and reflects a user-set name.
- [ ] JSON backup export, JSON import (replace and merge with newer-wins and counts), CSV exports, ICS download, backup reminder card, and Delete all data work and are tested (including import from Welcome).
- [ ] Safety copy, flags, under-18 block, disclaimers, evidence references, and the "self-reviewed, not externally clinically reviewed" statement are present exactly as specified.
- [ ] Accessibility checklist in DESIGN section 13 passes; axe has zero serious/critical issues in the single dark theme.
- [ ] Performance budgets met; Lighthouse mobile Performance >= 90; zero CSP violations.
- [ ] No anti-pattern from DESIGN section 12 present; dark screenshot review at 375px and 1280px signed off.
- [ ] GitHub Pages configuration is ready but not published: `npm run build:pages` passes, `dist/404.html` exists, `verify-pages-build.mjs` passes, workflow is present, no remote or push was made.
- [ ] VISUAL: dark screenshots for Today, Plan, Planner (3 pm), Rhythm Clock, Consistency, Report detail attached to the final handoff.

---

## 14. Deferred decisions and known limits

- Push notifications: out of scope. They require a server. Do not render disabled push controls. The `.ics` download is the v1 reminder bridge.
- Cloud accounts and sync: out of scope per the user's Q3 answer (device-only). If ever added, it needs a backend, an auth model, a sync/conflict design, and a new privacy decision. Until then, phone and laptop exchange data only through JSON backup export/import.
- Companion chat: never (user Q2 A). The companion stays a deterministic line engine.
- Wearable import: P2; sleep logs remain the source of truth and self-report language stays.
- Localization: English only (user Q10). Strings live in component code and catalog for now; if a second language is added, extract to a message catalogue and add locale-aware date formatting.
- SRI simplification: DST days are compared on 1440 local clock minutes. Document in the "How this works" disclosure.
- Self-report latency: fixed from onboarding; a later version can learn the average time from "Going to sleep now" to wake minus cycles, but v1 does not infer latency from logs.
- Backup merge uses `updatedAt` (device clock) for last-write-wins; skew under a few minutes is acceptable. The import dialog reports counts so the user can see what changed.
- No external clinical review before launch (user Q8 B): recorded as accepted risk with internal self-review only. Revisit before public launch at scale.
- GitHub Pages deploy is deferred: the workflow and base-path build are prepared and tested locally, but nothing is pushed or published until the user asks.
