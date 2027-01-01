# Somnia: User Decisions

> Version 1.5 · Status: v1 built locally (lavender Signal design, ADHD-friendly simplification, first-run Planner/Rhythm tours, reset tooling)
> Companion docs: `DESIGN.md` (visual and interaction design), `HANDOFF.md` (build spec for the implementation agent).
> Version 1.1 records the user's answers to the ten open questions from v1.0 (Q1 to Q10). All ten are resolved; see section 8.

## How to use this document

This is the product decision record for Somnia. It captures what we are building, for whom, and the calls already made so the build does not stall on re-litigating them. Every decision is reversible at the token or module level if the user asks.

---

## 1. Product in one paragraph

Somnia is a personal sleep-rhythm companion for adults who want steadier sleep and brighter mornings. It turns self-reported sleep into a personalized REM-support plan, explains the user's circadian rhythm, learns their habitual timing, answers questions like "I want to sleep at 3 pm, when should I wake up?", tracks consistency, records unusual patterns, and produces a weekly report. A cloud character, named by the user (default label **"your cloud"**), keeps the experience warm. Everything runs and stays on the user's own device.

Tagline: **Sleep in step with your body.**

## 2. Who it is for

**Primary user:** adults 18 to 45 with irregular sleep-wake timing (students, remote or hybrid workers, late chronotypes, rotating shift workers) who keep a phone or laptop nearby and want structure without buying a wearable.

**Secondary user:** anyone curious about their circadian rhythm and how daily habits move it.

**Not for:** children and adolescents, or anyone seeking diagnosis or treatment of a sleep disorder. Somnia screens for red flags and refers to a clinician instead.

**Core job to be done:** "Tell me what to do tonight and each day so my sleep timing becomes regular and I feel awake when I should."

---

## 3. Decision log

| ID | Area | Decision | Why |
|---|---|---|---|
| D1 | Platform | Installable PWA, mobile-first, works on phone and laptop from one codebase. | One small app, no app stores, works on both devices the user named. |
| D2 | Data | Device-only storage in IndexedDB. No accounts, no backend, no cloud sync in v1. Backup and transfer happen through JSON export and import. | User answered Q3 with device-only. Zero running cost, zero server breach surface, works fully offline. |
| D3 | Accounts | No sign-in, no accounts. One local profile per browser/device. | Not needed without a backend. Frictionless first run. |
| D4 | Companion | The cloud companion is named by the user in Settings. Until named, the app calls it **"your cloud"**. Behavior is a deterministic state-and-line engine. No LLM chat, ever. | User answered Q1 and Q2. "Your cloud" stays warm without a fixed character name; a deterministic engine is safe, offline, and free. |
| D5 | REM honesty | Somnia does not claim to measure REM sleep. It computes a transparent behavioral **REM-support score** (0 to 100). | No EEG or wearable means no direct REM measurement. The app targets behaviors evidence links to REM-protective sleep: sufficiency, regularity, circadian alignment, lower evening alcohol. |
| D6 | Planner | Sleep-cycle math with a 90-minute cycle and user latency (default 15 minutes). Sleep-at and wake-at modes. Auto-classifies nap versus main sleep with a visible override. | Gives the requested 3 pm answer accurately and safely for both naps and night sleep. |
| D7 | Consistency | Track SRI (Sleep Regularity Index), wake-time SD, sleep midpoint, social jetlag, target adherence, logging streak, and anchor streak. | SRI is a published, interpretable regularity metric; the others are simple and complementary. |
| D8 | Plan | One active focus at a time (maximum 1 active experiment) for 7 days. One weekly focus. Each recommendation carries an evidence grade (A, B, C) and source. | Focus beats a checklist; one focus at a time is calmer for ADHD users. Evidence labels keep the app credible. |
| D9 | Patterns | Deterministic, explainable detection rules plus a user event journal. Users can confirm or dismiss each finding. No machine learning in v1. | Every alert can show its evidence; avoids unexplainable claims. |
| D10 | Weekly report | Computed on the device at the end of each local week (Monday to Sunday), stored as a snapshot in IndexedDB. Minimum 4 logged nights for a full report; otherwise "Building your baseline". | No server job needed; reports work offline. |
| D11 | Reminders | In-app prompts plus downloadable `.ics` calendar entries for the bedtime window and wake anchor. No push notifications in v1. | Push needs a server. `.ics` works everywhere, including installed iOS PWAs, with no dead controls. |
| D12 | Stack | Vite + React 19 + TypeScript + Tailwind CSS v4, React Router, Dexie (IndexedDB), npm. Hand-built SVG charts. Vitest and Playwright (Chrome channel locally). Hosting target: GitHub Pages, deployed later. | Small bundle, strong offline story, no backend. GitHub Pages needs only static files. npm is used because pnpm/corepack was not enabled on this machine. |
| D13 | Design | Dark-only "Signal" design, lavender on black: near-black lavender-tinted surface, pale lavender-ivory text, lavender primary (`#bda6ff`), periwinkle/orchid/rose data marks. Bricolage Grotesque headings, Archivo UI/body, IBM Plex Mono clocks and data. Tight radii, hairlines, opaque dialogs. | User answered Q6 with dark only and asked for no generic AI look, then switched the accent from orange to lavender/purple shades across the whole app. |
| D14 | Safety | Adults 18+. Educational, not a medical device. Onboarding screens for loud snoring or gasping, falling asleep while driving or working, and frequent daytime sleepiness. Red flags produce a persistent "talk to a clinician" card. | The most important harm to avoid is a missed sleep disorder or a user trusting an app over care. |
| D15 | Privacy | All data stays in the browser on the device. No network calls for user data, no trackers, no analytics SDK. Export JSON and CSV; import JSON to restore; delete data wipes IndexedDB. | User answered Q3 with device-only. Local-only is the strongest privacy stance and the simplest build. |
| D16 | Locale | English only in v1. 12-hour default with a 24-hour toggle. Device timezone detection. | User answered Q5 and Q10. The user wrote "3 pm", so 12-hour is the default display. |
| D17 | Naming | App: Somnia. Companion: chosen by the user, default label "your cloud". Tagline: "Sleep in step with your body." | User answered Q1. "Your cloud" works as both a placeholder and an affectionate label. |
| D18 | Scope guardrails | No wearable integrations, no social feed, no AI chat, no payments, no native apps, no cloud backend in v1. | Keeps the build to roughly two weeks of focused work. |
| D19 | Performance | Mobile LCP under 2.0 s on a mid-tier phone over 4G, initial JS under 180 KB gzipped, offline use, reduced-motion support. | A bedtime app must open instantly in poor connectivity. |
| D20 | Success measures | Activation: onboarding complete plus first sleep log within 24 hours. Habit: at least 4 logged nights per week. Outcome: wake-time SD decreases, regularity score rises, sleep duration moves toward 7 to 9 hours. Retention: week-4 return. | We optimize for steadier rhythm, not for time in app or streak anxiety. |
| D21 | Hosting | GitHub Pages, deployed later. The build is prepared and verified locally for the project-site base path (`/somnia/`), with `404.html` SPA fallback, `.nojekyll`, and an inert deploy workflow; nothing is pushed or published. | User answered Q4. |
| D22 | Clinical copy review | No external clinician review before launch (user answered Q8 with B). Keep conservative copy, evidence grades, red-flag cards, and disclaimers, and record an internal content self-review date. | User decision, recorded as an accepted risk in section 7. |
| D23 | ADHD-friendly simplification | Four primary tabs (Today, Planner, Rhythm, You); full plan library is a secondary screen reached from Today. One active focus at a time. One primary action per Today and Planner view; secondary options, stats, and the library behind disclosures. Footer disclaimer only on Today. Onboarding goals chips removed; You merges backup/calendar/export. | End users have ADHD: less clutter and fewer choices, while every original feature stays reachable. |

---

## 4. Feature scope

### In v1

1. **Onboarding** (6 short steps): current sleep timing, target wake anchor, sleep latency, sleep need, caffeine and alcohol, screen and meal habits, shift-work flag, red-flag screen, plan reveal.
2. **REM improvement plan**: personalized from onboarding and updated weekly; one active focus at a time; recommendation library (9 plans, grouped by Morning, Day, Evening, Night) collapsed behind a disclosure; evidence grade and citation for each.
3. **Circadian rhythm explainer**: interactive 24-hour dial relative to the user's schedule (sleep window, estimated melatonin rise, core temperature minimum, morning light window) with plain-language cards and caveats.
4. **Consistent sleep and wake recommendations**: wake anchor first; bedtime window derived from wake anchor, latency, and 5 cycles (6 cycles if sleep need is 8.5 hours or more).
5. **Habitual timing learning**: rolling 7-day median sleep start, wake time, and midpoint, shown as "your rhythm now" against "your target rhythm" on the Rhythm screen.
6. **Sleep planner**: "Sleep at" and "Wake at" modes. Outputs nap and main-sleep wake options with durations, sleep-inertia notes, and circadian caveats. Includes the exact 3 pm example from the user.
7. **Cloud companion ("your cloud")**: user-named cloud character present on Today, Plan, Planner, and Reports; states: calm, bright, sleepy, cheering, concerned, thinking. Deterministic lines. Name setting lives in You; blank name displays "your cloud".
8. **Unusual patterns**: automatic detection rules (12 in v1) plus a journal for events such as alcohol, late caffeine, travel, stress, illness, and shifts. Confirm or dismiss findings.
9. **Consistency tracking**: regularity score (SRI), wake-time SD, midpoint stability, social jetlag, target adherence, streaks, 14-night timing chart, 28-day heat strip.
10. **Weekly reports**: Monday headline, stats and trend, experiment outcomes, top pattern, next week's single focus; archive of snapshots; copy summary.
11. **Settings and data**: profile, companion name, schedule, time format, units, `.ics` download, JSON backup export and import, CSV export, delete all data, evidence and disclaimers.

### Later (explicitly deferred, not in v1)

- Optional cloud backup or accounts (would require a backend and a new privacy decision).
- Wearable import (Apple Health, Google Fit, Fitbit) to replace self-reported timing.
- Multi-language support (strings externalized from day one).
- Real push notifications (requires a server; `.ics` is the v1 bridge).

### Never

- "Ask your cloud" LLM chat (user answered Q2 with A).
- Public share cards or social feeds.
- Diagnosis of insomnia, sleep apnea, restless legs syndrome (RLS), narcolepsy, or any condition.
- Measuring REM, sleep stages, or SpO2.
- Supplement or medication recommendations.
- Alarm sounds, sleep sounds, or a smart-light controller.

---

## 5. Key decisions in detail

### 5.1 The REM framing (D5)

REM sleep is concentrated in the second half of the night and is shaped by circadian phase, total sleep time, sleep regularity, alcohol, and some medications. A phone app without EEG cannot measure it. Somnia therefore:

- Says clearly, in the Plan screen and evidence page: "Somnia does not measure REM sleep. Your REM-support score reflects behaviors linked with REM-protective sleep."
- Scores 5 components: duration 30%, regularity 25%, circadian timing 20%, evening substances 15%, wind-down and environment 10%.
- Never claims a numerical REM increase, never sells supplements, and never tells a user to change prescribed medication.

### 5.2 Planner rules (D6)

- Cycle = 90 minutes. Latency = self-reported time to fall asleep, snapped to 5, 15, 30, or 45 minutes (default 15).
- **Naps**: quick reset = lights out + 20 minutes; full cycle = lights out + latency + 90 minutes. A full-cycle nap is the REM-relevant option; the 20-minute nap is the clear-headed option.
- **Main sleep**: options at 4, 5, or 6 cycles from lights out, with 5 cycles recommended by default and 6 cycles when onboarding sleep need is 8.5 hours or more.
- **Auto intent**: if the chosen sleep time falls inside the user's night window (target bedtime minus 90 minutes, circularly, to wake anchor plus 60 minutes), treat it as main sleep; otherwise treat it as a nap. A visible segmented control lets the user override.
- **3 pm example** with a 7:00 am wake anchor, 11:15 pm target bedtime, and 15-minute latency:
  - Nap, full cycle (recommended because it ends 6 h 30 m before bedtime): sleep at 3:00 pm, alarm 4:45 pm (about 1 h 45 m in bed, about 90 minutes asleep, reaches REM in the final third).
  - Nap, quick reset: sleep at 3:00 pm, alarm 3:20 pm (20 minutes in bed).
  - Main sleep (only if the user's schedule truly requires daytime sleep): 4 cycles wakes 9:15 pm, 5 cycles wakes 10:45 pm, 6 cycles wakes 12:15 am, with a circadian-misalignment caveat.
  - Late-nap caveat: a full-cycle nap that ends within 4 hours of the target bedtime gets a "prefer the 20-minute reset" note and the quick reset becomes the recommended option.
- **Wake-at mode**: for a 7:00 am wake with 15-minute latency, bedtimes are 9:45 pm (6 cycles), 11:15 pm (5 cycles), and 12:45 am (4 cycles).
- Ambiguity: a typed "3" without AM/PM is not accepted. The time control always makes AM/PM explicit.
- Times already passed resolve to the next day and the result says so ("Tomorrow").

### 5.3 Consistency metrics (D7)

Definitions are in `HANDOFF.md` section 5. The display uses a 0 to 100 regularity score derived from SRI. Bands: under 40 "Irregular", 40 to 69 "Building", 70 to 84 "Steady", 85 and above "Strong". Three to four logged nights is the minimum for a score; otherwise show "Baseline building".

### 5.4 Plan and experiments (D8)

- One active focus at a time (at most 1 active experiment), each 7 days. The weekly report can retire it and suggest the next.
- Every experiment states what to do, when, why it matters, its evidence grade, and its source.
- Grades: **A** = guideline or strong consistent evidence; **B** = moderate evidence from controlled or observational studies; **C** = plausible, limited evidence. Sleep hygiene alone is not presented as a cure; for chronic insomnia the app points to CBT-I as first-line care.

### 5.5 Companion (D4)

The companion is a gentle, non-human cloud character. The user can give it a name in You; if the field is blank, every label uses **"your cloud"**. Deterministic engine inputs: local time relative to wake anchor, today's log state, current streak, latest pattern severity, unread report. Output: state, headline, optional second line. The companion never uses guilt language, never claims feelings as facts, and never gives medical advice. It has no chat interface and no LLM. A subtle "Saved on this device" line sits beside it.

Default state and line catalogue lives in `HANDOFF.md` section 8 and `DESIGN.md` section 10.4. Lines that address the companion by name use the resolved display name (for example, "Your cloud is here" becomes "<Name> is here" only if a name was set; otherwise keep the line pronoun-free).

### 5.6 Weekly report and data snapshots (D10)

- Week runs Monday 00:00 to Sunday 23:59 in the device's current timezone.
- A report is generated on first open after the week closes, or on demand once 7 days have passed since the last report.
- Reports are stored as immutable snapshots in the local `reports` table so later log edits do not rewrite history.
- If fewer than 4 nights are logged, the report is marked "Building your baseline" and shows only sample size, duration, and one gentle next step.
- Language is associational: "During your morning-light week, average sleep was 22 minutes longer", not "morning light caused 22 more minutes of sleep".

### 5.7 Device storage and backup (D2, D3, D15)

- All data (profile, sleep logs, day events, experiments and check-ins, pattern feedback, report snapshots, companion name) lives in IndexedDB in the current browser on the current device. Nothing is uploaded.
- Because browser storage can be cleared and there is no server copy, the app offers **Export backup (JSON)** and **Import backup (JSON)**. Import supports "Replace everything" and "Merge" (newer `updatedAt` wins by record id), validates the file with zod, and confirms before applying.
- After the first night is logged and whenever 7 or more days have passed since the last backup export, Today shows a one-line, dismissible reminder: "Back up your data to a file. Everything stays on this device."
- On first run after onboarding, the app requests persistent storage when available (`navigator.storage.persist()`); failure is silent.
- CSV export produces `somnia-sleep-logs.csv` and `somnia-events.csv` for spreadsheets.
- Delete data removes the IndexedDB database, localStorage keys, and the service worker cache, then returns to onboarding. No account deletion exists because there are no accounts.
- The same profile is usable on phone and laptop only by exporting from one and importing on the other; there is no automatic sync.
- Data is not encrypted by the app beyond the browser's and operating system's own protections. Anyone with access to the unlocked device and browser profile can open Somnia and see the data. The privacy page says this plainly.

### 5.8 Safety (D14, D22)

- Onboarding flags: loud snoring or gasping, someone noticing stopped breathing, falling asleep while driving or working, and frequent daytime sleepiness. Any flag shows a persistent "Worth a clinician visit" card in Today and Patterns. It cannot be hidden permanently without an explicit "I've talked to a clinician" acknowledgment, and never names a diagnosis.
- Disclaimer footer shown on the Today page only: "Somnia is an educational sleep-rhythm tool. It is not a medical device and does not diagnose or treat any condition. Talk to a clinician about persistent sleep problems." The About, Evidence, and Privacy pages keep their own explanatory limits copy; onboarding, Planner, Plan, and report footers do not repeat it.
- Users 18+ only. Under-18 users see a friendly block explaining Somnia is designed for adults.
- Per the user's answer to Q8, an external clinician review is **not** a launch gate. Content remains conservative: no diagnostic claims, explicit evidence grades, red-flag referral card, and disclaimers on every relevant surface. The catalogue records an internal self-review date (`CATALOG_REVIEWED_ON`) and this limitation is noted in the privacy/about page.

### 5.9 Privacy (D15)

- Stored on device only: profile answers, companion name, sleep logs, day events, experiments and check-ins, pattern feedback, weekly report snapshots, settings.
- Never collected or transmitted: contact details, location, health device data, payment info, analytics identifiers, or crash telemetry. The app makes no network requests for user data. (The only network activity is loading the app's own static files and fonts from its own origin.)
- Export: JSON backup (full, re-importable) and CSV (sleep logs, events). Import: JSON backup only, validated, with replace or merge.
- Deletion: one action wipes IndexedDB, localStorage, and cache, then resets the app.
- Privacy page lists all of the above in plain language and states that device-level access is not protected by a Somnia PIN in v1.

### 5.10 ADHD-friendly simplification (D23)

- **Four primary tabs:** Today, Planner, Rhythm, You. Plan is not a tab; Today links to "See all 9 plans and recommendations". Rhythm segments: Clock, Progress, Patterns, Reports.
- **One focus at a time:** max 1 active experiment. Today shows the active focus (or the single top suggestion with "Start this plan") and an **Open your REM plan** button. The "More plans you can add" list lives directly on Your REM plan page, not on Today. Plan has a **Return to homepage** button and also carries the "What shifts your clock" cards (moved from Rhythm).
- **Today is calm:** header (date + one greeting, never twice), companion card, Tonight card with one primary action, focus card (with Open your REM plan button), plus slim banners only when relevant (pending clinician flag, backup due, unread report). The More plans card, Consistency mini card, Insight card, and duplicate empty-state card are removed from Today.
- **Planner is calm:** only the recommended result card is visible; secondary options, the daytime main-sleep line, and notes sit behind one "Show other options" disclosure.
- **Plan is calm:** explainer and the full 9-plan library are collapsed by default; the active focus is the only open card.
- **Progress is calm:** two key stats visible; the other four stats behind "More stats"; Patterns shows two cards then "Show all patterns"; report REM parts behind "See the five parts".
- **Less repetition:** the disclaimer footer appears only on Today. Onboarding drops the unused goals chips; You merges storage, calendar, and exports into "Backup and data" and drops the unused temperature-unit control.
- **First-run page tours:** Planner and Rhythm each show a 3-step tour the first time they are opened (Back/Next/Skip/Got it; stored in localStorage `somnia.tour.planner` / `somnia.tour.rhythm`). They never block returning users and are keyboard-operable.
- **Reset and replay:** You → Backup and data → "Reset app and replay onboarding" clears everything on the device and returns to onboarding; `/?reset=1` does the same from the URL. The first load of this build runs a one-time reset so all onboardings and tours can be checked; it never runs again on later loads.
- **Not removed:** every original capability (planner, circadian explainer, REM plan, consistency, patterns, reports, backup, ICS, CSV) stays reachable.

---

## 6. Reference standards and sources

The science content in v1 draws from these sources. Exact citations for the app's evidence page are in `HANDOFF.md` section 8.

- Adults need 7 or more hours of sleep per night (AASM and SRS consensus, Watson et al., 2015).
- Sleep regularity predicts academic, metabolic, and mood outcomes better than duration alone in several cohorts (Phillips et al., 2017; Lunsford-Avery et al., 2018).
- Morning bright light is the strongest circadian cue; evening light delays the clock (Wright et al., 2013; Chang et al., 2015).
- Caffeine 6 hours before bed measurably reduces sleep (Drake et al., 2013).
- Alcohol suppresses REM in the first half of the night (Ebrahim et al., 2013).
- A 60 to 90 minute nap can include REM; short 10 to 20 minute naps reduce sleepiness with less inertia (Mednick et al., 2003; Brooks & Lack, 2006; Milner & Cote, 2009).
- CBT-I is first-line behavioral care for chronic insomnia (Edinger et al., 2021).
- Sleep hygiene has modest average effect but is a sensible, low-risk foundation (Irish et al., 2015).

---

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| User mistakes REM-support score for measured REM | Explicit "not measured" label next to the score; explainer on first view; never use the word "measured". |
| User with sleep apnea or severe daytime sleepiness relies on the app | Onboarding flags, persistent clinician card, no diagnosis language, transparency about limits. |
| Device lost, browser data cleared, or storage evicted (no server copy) | JSON backup export and import; backup reminder after first log and weekly after changes; request persistent storage; CSV exports for spreadsheets. |
| Data visible to anyone with the unlocked device or browser profile | Stated plainly on the privacy page; delete-all action; no hidden tracking; recommend a device passcode (OS level) in the privacy copy. |
| Two browsers or devices drift apart | Expected in device-only mode. You screen explains: "Each device keeps its own copy. Use Export backup and Import backup to move or copy your data." |
| No push reminders (no server) | In-app prompts plus `.ics` calendar download for wind-down, lights out, and wake anchor. No dead push controls. |
| DST and timezone bugs (the planner is all about clock times) | All time math in one pure module with DST test vectors for Europe/Berlin and America/New_York. |
| Self-report inaccuracy | Language says "self-reported"; no stage claims; latency adjustable in Settings. |
| Overwhelm and advice fatigue (ADHD users) | Four primary tabs; one focus at a time; one primary action per Today/Planner view; secondary stats, library, and options behind disclosures; compact copy; no duplicate greeting; no guilt. |
| No external clinician review before launch (user decision Q8 B) | Conservative copy, evidence grades, red-flag clinician card, disclaimers, internal self-review date recorded; revisit if the app is offered publicly at scale. |
| Content staleness | All recommendations and citations live in one frozen catalogue file with a review date. |
| GitHub Pages routing breaks deep links or PWA scope | Use base path `/somnia/`, copy `index.html` to `404.html`, test deep links and service worker scope in a production preview before any deploy. |

---

## 8. User answers to the open questions (all resolved)

| # | Question | User answer | Effect |
|---|---|---|---|
| Q1 | Companion name | Let the user name it; if left unnamed, call it **"your cloud"** | D4, D17, DESIGN 4.6 / 6.9, HANDOFF profile `companionName` and `companionDisplayName` |
| Q2 | "Ask your cloud" LLM chat | **A: Never** | Removed from Later; companion stays deterministic |
| Q3 | Cloud backend | **C: Device-only, no cloud** | D2, D3, D15; no Supabase, no auth, no sync; JSON backup instead |
| Q4 | Hosting | **GitHub Pages, deploy later** | D12, D21; Vite base `/somnia/`, `404.html` fallback, deploy workflow prepared but not published |
| Q5 | Default time format | **A: 12-hour**, toggle in Settings | D16, unchanged in design |
| Q6 | Theme | **Dark only** | D13; single dark token set, no theme switcher, no light theme |
| Q7 | Shareable weekly report card | **A: No public share in v1**; copy summary only | D10, unchanged in design |
| Q8 | Clinical wording review before launch | **B: No external clinician review** | D22; accepted risk in section 7; keep safety copy and disclaimers |
| Q9 | Monetization | **A: None in v1** | No payments |
| Q10 | Language | **English only** | D16 |

No open questions remain. Any new question raised during the build goes in `HANDOFF.md` section 14.

---

## 9. Assumptions

- The user is an adult logging their own sleep; one profile per browser/device.
- Sleep logs are entered manually with start and wake times (plus quality and optional note). No wearable is required.
- "Habitual sleep timing" is learned from rolling 7-day medians of logs, not from device data.
- "Normally sleep at night" is the default; shift workers are supported by editing the wake anchor and target bedtime.
- A user who wants the same data on phone and laptop accepts manual JSON export/import because there is no cloud sync.
- English is the only UI language in v1.

---

## 10. Definition of done for the product

Somnia v1 is done when an adult can install it on a phone and open it on a laptop, finish onboarding in under 3 minutes, log a night offline, get a correct answer for "I want to sleep at 3 pm", see their circadian rhythm explained relative to their own schedule, receive a personalized plan with one active focus at a time, see consistency and unusual patterns after a week of logs, read a weekly report, name or keep "your cloud", export and re-import a JSON backup, export CSV, delete all data, and see no network calls carrying user data. All of this must pass the accessibility, performance, and safety checks in `HANDOFF.md` section 12, with the GitHub Pages build configuration ready even though deployment happens later.
