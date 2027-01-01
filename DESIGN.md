# Somnia: Design Specification

> Version 1.5 · Companion to `USER_DECISIONS.md` and `HANDOFF.md`.
> Dark-only lavender-on-black "Signal" design + ADHD-friendly simplification: 4 primary tabs, one focus at a time, one primary action per screen, progressive disclosure, first-run page tours for Planner and Rhythm, footer disclaimer only on Today.
> Dark-only lavender-on-black "Signal" design + ADHD-friendly simplification: 4 primary tabs, one focus at a time, one primary action per screen, progressive disclosure, footer disclaimer only on Today.
> Dark-only lavender-on-black "Signal" design (no serif, no wellness-green, no orange): Archivo + Bricolage Grotesque + IBM Plex Mono; lavender, periwinkle, orchid, and rose on near-black. Companion named by the user (default "your cloud"), device-only storage, GitHub Pages hosting later.
> Reflects the user's answers (dark-only theme, companion named by the user with default "your cloud", device-only storage, GitHub Pages hosting later) and the Signal redesign: no serif, no wellness-green palette, no soft rounded "calm app" look.
> Loaded skills that shaped this document: ui-ux-pro-max (design system exploration), impeccable (product register, accessibility, anti-patterns, OKLCH palette discipline), codebase-design (module seams referenced in HANDOFF).

---

## 1. Direction

**Scene sentence.** At 11:40 pm in a dark bedroom, a phone at low brightness shows an ink-black surface with warm ivory type and one lavender line: "Lights out at 11:15. Dim now." At 7:05 am in a bright kitchen, the same ink-black surface holds an pale-lavender morning line: "Light now, 10 minutes." One theme, tuned for low light and high contrast in both moments.

**Brand idea:** *Night instrument.* A calm, precise sleep instrument: the circadian dial, the planner's monospace clock readout, and the pale cloud glyph. It should read like a well-designed timing device or a science journal margin, not a wellness brochure.

**Not:** mystical (no zodiac, no "moon child"), clinical (no hospital blues and dashboards), gamified (no coins, confetti, or streak guilt), or soft "calm app" (no serif display type, no mint/amber wellness palette, no blush-cheek mascots).

**Exploration dials:** variance 4/10 (restrained), motion 3/10 (subtle, purposeful), density 4/10 (comfortable).

**Color strategy:** restrained and high-contrast, lavender on black. A near-black lavender-tinted surface carries every screen; pale lavender-ivory ink carries the text. Lavender (`#bda6ff`) is the signal for primary actions, active states, and sleep data; lighter lavender carries links and focus rings; periwinkle, orchid, and rose carry nap, REM, and alert marks. Purple shades do the brand work; saturated color stays under 15% of the area. Semantic colors appear only for status.

**Typography strategy:** three families with clear jobs and no serif. **Bricolage Grotesque** for the wordmark, screen headings, and report headlines. **Archivo** for all body, buttons, labels, and forms. **IBM Plex Mono** for clock readouts, times, axis ticks, and small data labels. A large monospace time is the visual anchor of the planner and the tonight card.

**Voice:** calm, plain, specific, never scolding. Sentences name a time and an action. Evidence is described as association unless it is guideline-level. No em dashes in product copy. No exclamation marks.

---

## 2. Design tokens

All color tokens are authored in OKLCH. Hex values are provided for quick reference and must match the OKLCH definition. Contrast ratios are enforced by `tests/unit/tokens.test.ts`, which parses `src/ui/tokens.css` and recomputes every documented pair.

### 2.1 Color tokens (only palette: dark "Signal", lavender on black)

Somnia has one theme. These are the only color tokens; there is no light token set.

| Token | OKLCH | Hex | Use |
|---|---|---|---|
| `--bg` | `oklch(0.135 0.012 285)` | `#08080d` | Page background, `meta theme-color` |
| `--surface` | `oklch(0.185 0.016 285)` | `#12121a` | Cards, sheets, sidebar |
| `--surface-2` | `oklch(0.235 0.02 285)` | `#1d1d27` | Inset areas, tracks, pressed secondary |
| `--ink` | `oklch(0.955 0.01 300)` | `#f1eff6` | Pale lavender-ivory text (12.18:1 on bg, 8.12:1 on surface) |
| `--ink-muted` | `oklch(0.80 0.02 290)` | `#bdbcca` | Secondary text, placeholders, helper text (6.49:1 on surface, 4.76:1 on surface-2) |
| `--line` | `oklch(0.30 0.022 285)` | `#2c2c39` | Borders and dividers |
| `--primary` | `oklch(0.78 0.13 295)` | `#bda6ff` | Primary button fill, active indicators, sleep marks |
| `--primary-hover` | `oklch(0.83 0.12 295)` | `#cdb8ff` | Primary hover |
| `--primary-pressed` | `oklch(0.72 0.14 295)` | `#ab91f2` | Primary pressed |
| `--on-primary` | `oklch(0.16 0.03 295)` | `#0e0a19` | Text and icons on primary (7.60:1; 8.24:1 on hover) |
| `--primary-text` | `oklch(0.85 0.10 298)` | `#d5c0ff` | Text links, active nav label, focus ring (10.32:1 on bg, 6.88:1 on surface) |
| `--accent` | `oklch(0.84 0.08 295)` | `#cec1fa` | Pale lavender: info, soft highlights |
| `--on-accent` | `oklch(0.17 0.02 295)` | `#100e17` | Text on accent (7.70:1) |
| `--success` / `--success-soft` | `oklch(0.82 0.10 165)` / `oklch(0.23 0.035 165)` | `#82d9b4` / `#0b2219` | Success text and badge (5.07:1) |
| `--danger` / `--danger-soft` | `oklch(0.80 0.14 5)` / `oklch(0.22 0.045 5)` | `#ff95b2` / `#2c1118` | Errors, destructive, alerts (5.23:1; 6.00:1 on surface) |
| `--info` / `--info-soft` | `oklch(0.84 0.08 295)` / `oklch(0.22 0.035 290)` | `#cec1fa` / `#1a182a` | Informational callouts (5.55:1) |
| `--warning` / `--warning-soft` | `oklch(0.85 0.11 80)` / `oklch(0.24 0.04 80)` | `#f4c677` / `#291d07` | Warnings, evidence grade C (5.03:1; 6.91:1 on surface) |
| `--chart-sleep` | `oklch(0.78 0.13 295)` | `#bda6ff` | Sleep bars and sleep-window arcs (9.18:1 on bg) |
| `--chart-nap` | `oklch(0.76 0.10 265)` | `#92b0f1` | Periwinkle, nap marks (9.03:1 on bg) |
| `--chart-rem` | `oklch(0.77 0.13 325)` | `#de96e2` | Orchid, REM/morning markers (8.87:1 on bg) |
| `--chart-alert` | `oklch(0.80 0.14 5)` | `#ff95b2` | Rose, target-window misses and alerts (9.01:1 on bg) |
| `--chart-neutral` | `oklch(0.80 0.02 290)` | `#bdbcca` | Chart labels; gridlines are `--line` at 60% |
| `--companion-body` | `oklch(0.86 0.04 295)` | `#d2cce9` | The cloud fill: pale lavender |
| `--companion-face` | `oklch(0.17 0.025 295)` | `#100d19` | The cloud's eyes and mouth (8.04:1 on body) |
| `--focus-ring` | `oklch(0.85 0.10 298)` | `#d5c0ff` | 2px lavender focus ring, 2px offset |

Rules: never put body copy on `--primary` or `--accent` unless the token is `--on-primary` or `--on-accent`; placeholder text uses `--ink-muted`, never a darker gray (it would fail contrast on dark). Soft semantic backgrounds are reserved for badges and inline callouts with the matching semantic text token. Set `color-scheme: dark` on `<html>` so native controls, scrollbars, and form elements follow. Dark mode is the only mode: do not ship `prefers-color-scheme` branches or light fallbacks. Geometry is tighter than a typical consumer app: radii 4 / 8 / 12px, hairline 1px borders, no soft blobs. Dialogs and sheets must be opaque: `dialog` background is `var(--surface)` in unlayered CSS as well as via Tailwind's `bg-surface` class, because unlayered element rules override layered utilities.

### 2.2 Typography

Fonts are self-hosted via Fontsource: `@fontsource-variable/archivo`, `@fontsource-variable/bricolage-grotesque`, `@fontsource/ibm-plex-mono` (400, 500, 600), imported in `src/main.tsx`. No serif anywhere.

| Role | Family | Size / line-height | Weight | Notes |
|---|---|---|---|---|
| Wordmark | Bricolage Grotesque | 22px / 1.2 | 600 | Sidebar and onboarding only |
| Screen heading (h1) | Bricolage Grotesque | 26px mobile, 32px desktop / 1.15 | 600 | One per screen. `text-wrap: balance`. Letter-spacing -0.015em |
| Section heading (h2) | Archivo | 20px / 1.25 | 600 | |
| Card title (h3) | Archivo | 17px / 1.3 | 600 | |
| Body | Archivo | 16px / 1.5 | 400 | Never below 16px on mobile inputs |
| Body small | Archivo | 14px / 1.5 | 400 | Helper text, metadata |
| Caption / badge | Archivo | 12px / 1.4 | 500 | Uppercase sparingly for 1 to 2 word data labels; never as section eyebrows |
| Time display (planner) | IBM Plex Mono | 40px mobile, 44px desktop / 1.1 | 600 | `font-variant-numeric: tabular-nums` |
| Stat value | IBM Plex Mono | 24px / 1.2 | 600 | Tabular numerals |
| Axis ticks, small data labels | IBM Plex Mono | 12px / 1.4 | 500 | Dates, clock times, dial ticks |

Prose measure: 65 to 75 characters. Headings never tighter than -0.02em. No fluid clamp typography: this is a product UI with a fixed scale. Buttons use 15px, weight 600.

### 2.3 Spacing, radius, borders, elevation

- Spacing scale (px): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Page gutter: 16px mobile, 20px at ≥ 400px, 32px tablet, 40px desktop.
- Radius: `--radius-sm: 8px` (inputs small, chips inside), `--radius-md: 12px` (buttons, inputs, tabs), `--radius-lg: 16px` (cards, sheets, dialogs). Pills only for status chips and tags (`--radius-pill: 999px`). Nothing above 16px.
- Borders: 1px `--line` on cards and inputs; 2px `--primary-text` or `--focus-ring` for selection and focus. No colored side-stripe borders anywhere.
- Elevation: flat by default. One raised token for sticky bars, popovers, and sheets: `0 2px 6px oklch(0 0 0 / 0.45)`. Never pair a 1px border with a wide soft shadow on the same element.
- Z-index scale: `--z-base: 0`, `--z-sticky: 10`, `--z-nav: 20`, `--z-overlay: 40`, `--z-sheet: 50`, `--z-toast: 60`, `--z-tooltip: 70`. No arbitrary values.

### 2.4 Layout tokens

- Breakpoints: 640px, 768px, 1024px, 1280px. Mobile-first.
- Mobile: single column, 16px gutter, bottom tab bar, content bottom padding = 80px + `env(safe-area-inset-bottom)`.
- Tablet (≥ 768px): content max-width 720px centered; bottom nav persists until 1024px.
- Desktop (≥ 1024px): fixed sidebar 248px (`--surface`, 1px right border), main area max-width 1080px with 40px padding. Today, Plan, Planner, and report pages may use two columns (`minmax(0, 1.35fr) minmax(300px, 0.8fr)` with 24px gap). Rhythm and Settings stay single column for charts.
- Minimum touch target: 44 × 44px, 8px gap between adjacent targets.
- `min-h-dvh`, never `100vh`. No horizontal scroll at 320px width.

### 2.5 Motion tokens

| Token | Value | Use |
|---|---|---|
| `--dur-fast` | 150ms | Hover, pressed, check-in toggle |
| `--dur-base` | 200ms | Enter, fade, tab content |
| `--dur-slow` | 250ms | Sheet slide, planner result swap |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances and state changes |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Exits, 70% of enter duration |

Motion rules: transform and opacity only; nothing waits on animation to become visible; companion idle loop is 6s ease-in-out alternate, paused under reduced motion; no page-load choreography; no bounce or elastic curves. Under `prefers-reduced-motion: reduce`, all transitions collapse to a 100ms opacity crossfade or instant change and the companion loop stops.

---

## 3. Theme logic (dark only)

- One theme, always dark. There is no theme swatch, no system-preference switch, no time-of-day inversion, and no theme flash to prevent.
- `<html>` carries `data-theme="dark"` and `color-scheme: dark` statically; `meta[name="theme-color"]` is `#08080d`.
- `index.html` uses inline `style="background:#08080d"` on `<html>` (or the token equivalent) so first paint matches before CSS loads.
- Do not add `@media (prefers-color-scheme: light)` overrides. Every component is built and tested against the single token table in section 2.1.
- There is no time-of-day theme switch. The circadian idea lives in the Rhythm screen and the dark palette.

---

## 4. Components

Every interactive component ships all states: default, hover, focus-visible, active/pressed, disabled, loading, error where applicable. Focus ring is always 2px `--focus-ring` with 2px offset, visible on all backgrounds.

### 4.1 Buttons

- **Primary:** `--primary` fill, `--on-primary` text, 44px min height (36px in dense card actions), radius 12px, padding 0 16px. Hover `--primary-hover`, pressed `--primary-pressed`. Used once per view for the main action.
- **Secondary:** `--surface` fill, 1px `--line`, `--ink` text. Hover `--surface-2`.
- **Ghost:** transparent, `--ink` text, hover `--surface-2`. Used for tertiary actions and icon buttons.
- **Danger:** text `--danger` on transparent with 1px `--danger` border for destructive triggers; filled `--danger` with white text only inside the final confirmation dialog.
- **Loading:** label stays, leading spinner replaces the icon, `aria-busy="true"`, disabled styling at 50% opacity, no layout shift.
- Labels are verb + object: "Log sleep", "Start plan", "Save changes", "Delete all data". No "OK" or "Submit".
- Icon-only buttons need `aria-label` and a 44px hit area. Icons are Lucide SVG, 1.75px stroke, 20 or 24px.

### 4.2 Inputs

- Visible label above the field, 14px weight 500. Helper text below uses `--ink-muted` (4.5:1 minimum). Errors appear below the field in `--danger` with an icon and a specific recovery line.
- Height 44px minimum, 16px text on mobile, radius 12px, 1px `--line`, focus border `--primary-text` plus focus ring. Placeholder is never the only label.
- **Time field:** native `<input type="time">` is wrapped with an explicit AM/PM segmented control and a "Now" quick chip. Free-text parsing accepts `3 pm`, `3:00 pm`, `15:00`, `3:15` (in 12h mode, bare "3" is rejected with "Add AM or PM"). The resolved date label ("Today", "Tomorrow", weekday) appears under the field and updates live.
- Chips: 44px min touch height, radius pill, selected state uses `--primary` fill with `--on-primary` text plus a check icon.

### 4.3 Cards and sections

- Card: `--surface`, 1px `--line`, radius 16px, padding 16px mobile / 20px desktop. No cards inside cards. Sections on `--bg` use spacing and h2, not a card.
- Card with an action uses a footer row separated by a 1px divider (`--line`), not a nested box.
- Callouts: soft semantic background, matching semantic text for the icon and title, `--ink` for body, radius 12px, 14px padding. No left stripe.

### 4.4 Navigation

- **Mobile (< 1024px):** fixed bottom tab bar, height 56px + safe-area inset, `--surface`, 1px top border. Four items, icon 24px above an 11px label. Order: **Today** (House), **Planner** (Clock3), **Rhythm** (CircleDot), **You** (UserRound). Active: `--primary-text` icon and label, weight 600, 2px top indicator centered over the tab. Inactive: `--ink-muted`. Current route also sets `aria-current="page"`. The full plan library (`/plan`) is a secondary screen reached from Today ("See all 9 plans") and is not a primary tab: fewer choices, less overwhelm.
- **Mobile top bar:** 56px, screen title (h1 below the bar on scroll pages) and page-level actions on the right. No hamburger for primary navigation.
- **Desktop (≥ 1024px):** sidebar 248px with wordmark at top, the same four destinations as 44px rows (icon + label), active row uses `--surface-2` background and `--primary-text`. At the bottom: the companion mini (40px) with a quiet "Saved on this device" line and a small "Export backup" link.
- **Rhythm segments:** a segmented control (Clock, Progress, Patterns, Reports) below the h1 on all breakpoints; each maps to its own route (`/rhythm`, `/rhythm/progress`, `/rhythm/patterns`, `/rhythm/reports`) so back and deep links work. `/rhythm/consistency` stays as an alias for old links. On mobile, four short labels always fit; no scrolling needed.

### 4.5 Sheets, dialogs, toasts, skeletons

- Mobile forms use a bottom sheet (`<dialog>` or popover API, `position: fixed`), radius 16px top corners, drag handle, title, close button, max height 90dvh, scroll inside. Unsaved changes trigger a confirm before dismissal.
- Desktop uses a centered dialog (max-width 480px).
- Toast: bottom above tab bar, `--ink` background with `--bg` text, 4s auto dismiss, `aria-live="polite"`, one "Undo" action where relevant.
- Skeletons: `--surface-2` blocks with a 1.2s opacity pulse (static under reduced motion), reserved height to avoid layout shift. No center-spinner on page content.
- Empty states: icon, 1-line headline, 1 to 2 lines of explanation, one action. They teach the next step.

### 4.6 Your cloud (the companion)

The companion is a cloud character with no default proper name. The user may name it in You under **Your cloud**; every label uses that name when set and falls back to **"your cloud"** when blank. In component code and docs it is called "the companion" (component `<CloudCompanion />`).

- **Anatomy (SVG, viewBox 0 0 120 96):** one closed cloud silhouette (flat bottom, 4 soft puffs) filled `--companion-body` (pale lavender); two 5px circle eyes `--companion-face`; a 2px stroke mouth arc, all in the same dark ink. No cheeks, no outline, no drop shadow, no 3D, no gradients. The pale cloud on ink-black is the signature glyph; keep it flat and graphic.
- **States:**

| State | Eyes | Mouth | When |
|---|---|---|---|
| `calm` | Open dots | Small gentle smile | Default |
| `bright` | Open dots, slightly larger | Small open smile | Wake anchor to +4h |
| `sleepy` | Half-closed (scaleY 0.45) | Small flat line | Last 90 minutes before target bedtime, and overnight |
| `cheering` | Curved arcs (happy eyes) | Wider smile | After an on-window log, experiment check-in, or good report |
| `concerned` | Open dots, brows tilted up at center | Small straight line | New `flag` or unresolved `notice` pattern, red-flag card present |
| `thinking` | Dots looking up | Small "o" | Report generating or backup import/export in progress (max 2s before falling back to calm) |

- **Sizes:** 40px (sidebar), 96px (Today mobile), 128px (Today desktop, onboarding reveal), 160px (report header).
- **Motion:** idle float `translateY(0 → -4px)` 6s ease-in-out infinite alternate, plus a 1 → 1.02 breathing scale on the same loop. Blink every 5 to 8 seconds (160ms scaleY pulse) except sleepy and cheering. On state change, a 150ms crossfade of face only. All disabled under reduced motion.
- **Accessibility:** SVG is `aria-hidden="true"`, `focusable="false"`. The companion's line is always real adjacent text inside a `<p>`. Storage state is announced in text, never only by the companion, and check-ins are not color-only.
- **Personality:** never blames, never diagnoses, never over-promises. Two sentences maximum. Examples in section 10.4. Companion lines never speak in the third person. The user's chosen name appears only in headings ("Your cloud today" becomes "<Name> today" when a name is set); lines themselves work with or without a name.

### 4.7 Data visualization components

- **RhythmDial** (24h SVG circle, diameter 280 mobile / 360 desktop): 00:00 at top, clockwise, labels every 6 hours (00, 06, 12, 18) with 1-hour ticks. Layers toggled by a chip row above the dial: `Sleep window` (band from target bedtime to wake anchor in `--chart-sleep` at 22% opacity with a 2px boundary), `Body clock` (estimated markers in `--chart-rem`), `Last 7 nights` (thin arcs in `--chart-sleep`, with naps `--chart-nap`). Center shows the user's anchor time and "Wake anchor". Tapping or focusing a marker opens an inline detail row below the dial (not a hover-only tooltip). Direct labels for the four body-clock markers sit outside the ring and are shortened on mobile (labels list below the dial instead). A visible text legend and an ordered list of markers follow the SVG for screen readers.
- **NightTimingChart** (Consistency): rows are nights, x-axis is 30 hours from 18:00 to 24:00 next day, so a normal night fits one row without wrapping. Grid ticks at 6pm, 9pm, 12am, 3am, 6am, 9am, 12pm, 3pm, 6pm. Target window is a translucent `--chart-sleep` band behind the rows. Sleep is a rounded bar in `--chart-sleep`, naps in `--chart-nap`; a wake time outside the anchor band gets a small `--chart-alert` cap dot. Rows are scrollable up to 14 nights. Hover/focus reveals an inline detail line; a "Show as table" disclosure provides a real `<table>` with local times.
- **LoggingHeatStrip**: 28 cells (4 rows × 7 columns), radius 6px, height 28px. State: none = `--surface-2`; logged = `--chart-sleep` at 65%; on-window = `--chart-sleep` plus a 2px `--primary-text` ring. Each cell is a button with an accessible label ("Tuesday 14: logged, on window") and opens that day's detail.
- **TrendLine**: one series, 2px line, 40px above/below, 3px dots, last point direct-labeled with value, y-axis not padded with fake decimals, no gradient fill. Used for 8-week regularity or duration.
- **Metric row** (not a hero metric tile): label in 12px muted, value 24px tabular, delta chip showing arrow + "6 pts" with `--success` or `--danger`, and a one-line plain interpretation under it. No decorative icon, no mini sparkline on every metric.
- **Planner time rail:** optional small horizontal 24h rail (18:00 to 18:00) beneath the planner results when intent is `nap`: a tick for lights out and a span to each wake option, sharing the same axis as NightTimingChart. Renders only when option count is 2; skip it for main sleep to keep the screen calm.

All chart colors are paired with text or a shape: never color alone. Charts expose a text summary via `role="img"` + `aria-label` on the SVG, and interactive points are keyboard focusable.

### 4.8 First-run page tours (Planner and Rhythm)

- A lightweight 3-step tour appears the first time the user opens **Planner** or **Rhythm** (any Rhythm segment). It is a fully opaque Sheet dialog with the step title as its heading, one short paragraph, step dots and "Step X of 3", a **Skip** button (until the last step), **Back** (from step 2), **Next**, and **Got it** on the final step. The close X also marks the tour as seen.
- Stored as localStorage keys `somnia.tour.planner` and `somnia.tour.rhythm` (value 1 = seen). They are cleared by Reset app / `?reset=1`, so tours replay after a reset. No localStorage access means no tour.
- **Planner tour:** 1. "Plan a nap or a full sleep" (type when to sleep or wake; one recommended answer first). 2. "Built around 90-minute cycles" (20-minute reset, full cycle ≈ 1 h 45 m in bed, main sleep 4 to 6 cycles). 3. "More options stay out of the way" ("Show other options", daytime main-sleep line, add to calendar).
- **Rhythm tour:** 1. "This is your 24-hour clock" (sleep window + estimated markers from wake anchor and bedtime). 2. "One tab at a time" (Progress = regularity and timing chart, Patterns = unusual events, Reports = weekly recap; tap markers or rows). 3. "Estimates, not measurements" (schedule-based estimates, not sensors).
- Tours never block the page for returning users and are keyboard-operable (dialog focus trap, Escape closes and marks seen).

---

## 5. Information architecture

```
/welcome                     Onboarding (6 steps, internal step state; redirect here if incomplete)
/today                       Home: companion, tonight's window, quick log, one focus, more plans
/planner                     Sleep and nap planner (sleep-at and wake-at)
/rhythm                      Circadian clock explainer (segment: Clock)
/rhythm/progress             Regularity score, two key stats, timing chart, logging calendar
/rhythm/patterns             Unusual patterns feed and event journal
/rhythm/reports              Weekly report archive
/rhythm/reports/:weekStart   Single weekly report snapshot
/plan                        Secondary screen (not in the tab bar): full REM plan + 9-plan library
/you                         Profile, companion name, schedule, backup and data, about
/you/evidence                Evidence grades, references, disclaimer
/you/privacy                 Privacy policy and data controls
```

Guards: no profile or incomplete onboarding redirects to `/welcome`. A shared report link is not supported in v1. Unknown routes render a friendly not-found screen with a "Go to Today" button.

---

## 6. Screen specifications

### 6.1 Onboarding (`/welcome`)

**Purpose:** get from first open to tonight's window and the first experiment in under 3 minutes.

**Structure:** full-height single column, max-width 480px centered, no bottom nav. Top: progress bar (6 segments, `aria-valuenow`), "Back" ghost button, step count as text. Bottom: sticky primary CTA (safe-area aware). Draft answers autosave locally after each step.

1. **Welcome.** Wordmark, Bricolage display h1 "Sleep in step with your body." Body: "Somnia helps you steady your timing, protect REM-supporting sleep, and understand your own clock." Primary: "Set up my rhythm" (2 min). Secondary text link: "Import a backup file" (for moving data from another device; goes to the same import dialog as You, and after a successful replace continues to Today). Fine print: 18+ and educational-tool line, plus "Everything stays on this device."
2. **Your sleep now.** Usual bedtime, usual weekday wake, free-day wake (optional "same as weekdays"), time to fall asleep chips (<10, 10 to 20, 20 to 40, 40+), sleep need chips (7, 7.5, 8, 8.5, 9 hours). Helper: "You can change any of this later." Live social-jetlag preview when weekday and free-day wake differ by 60+ minutes: one info line, not a score.
3. **Your anchor.** Target wake time, prefilled with weekday wake, with a short explainer card: "Wake time is the anchor. Bedtime follows from it, and your clock follows from both." Shows the derived bedtime window live: "Bed window 11:15 pm to 11:45 pm, 5 cycles in bed" (or 6 cycles for 8.5h+ need).
4. **Your habits.** Caffeine: cups per day (0, 1, 2, 3+) and last cup time (optional). Alcohol: nights per week (0 to 7). Multiselect chips: screens in bed, late meals, rotating shifts, none. Keep static helper text under the group.
5. **Health check.** Sleepiness during the day (rarely, sometimes, often), do you ever fall asleep while driving or working (no, yes), loud snoring or gasping at night (no, yes, not sure), someone noticed pauses in breathing (no, yes, not sure). If any flag: show the "Worth a clinician visit" card immediately with reassuring copy and a "Continue" that acknowledges it. No diagnosis language.
6. **Your plan reveal.** Bricolage display h1 "Here's your starting plan." Three stacked items: (a) wake anchor and bedtime window; (b) first experiment (chosen by the plan engine, e.g., "Anchor your wake time"); (c) "Your cloud checks in here daily." Primary: "Start using Somnia". Fine print: "Everything stays on this device. Export a backup file any time from You." Restrained reveal: fade/translate 8px, 200ms; no confetti.

**States:** validation errors inline under the relevant field; health step always allows Continue after flags are acknowledged; loading only on final save (under 300ms locally, button shows spinner).

### 6.2 Today (`/today`)`

The screen answers two questions fast: "What do I do right now?" and "What is my one focus?" Designed for ADHD users: one primary action, at most four cards, no duplicate greeting, no lingering empty boxes.

**Full-width header:** date line (e.g. "Monday, June 15") in 14px muted, then the Bricolage h1 greeting ("Good afternoon, Sam" or "Good afternoon"). The greeting appears once only.

**Slim banners (only when relevant):**
- Clinician flag card when a red flag is pending (not dismissible without the explicit acknowledgment).
- Backup reminder as a slim one-line bar (Export backup / Later), not a card, when due.
- Weekly report ready as a slim one-line link row with a chevron, not a card.

**Single column, max-width 720px centered on desktop (calm and balanced; no empty side column):**
1. **Companion card (compact):** 80px companion, one line, a small "Saved on this device" check row. No extra stats.
2. **Tonight card:** "Tonight" label, wake anchor in monospace ("Wake 7:00 am"), "Lights out 11:15 pm to 11:45 pm", "About 7 h 30 m asleep. Your 7 to 9 hour range." One primary button: **Going to sleep now** (becomes **I'm awake** when a session is open), plus a ghost **Add a sleep or nap** button. Open-session recovery and window states as before (window open / closed, stale session notice). No other controls.

3. **This week's focus card (one focus only):**
   - If an experiment is active: title, grade badge, the exact "how" line, a 7-day progress bar with "3 of 7 days", and today's check-in (**Done today** for manual experiments; "Tracked automatically from your logs" for auto-measured ones). One secondary button **Open your REM plan** opens `/plan`.
   - If no experiment is active: the single top suggestion (title, grade, why, how) with **Start this plan** (primary) and **Open your REM plan** (secondary) side by side, plus helper "One focus at a time. You can change it later in Plan."

**Removed from Today (moved or dropped for calm):** the "More plans you can add" card (it lives directly on Your REM plan page), the Consistency mini card, the Insight card, the separate empty-state card (the focus card handles day one), and the second greeting line. Today shows at most three cards (companion, Tonight, this week's focus) plus slim banners.

**Footer:** only the Today page carries the disclaimer footer: "Somnia is an educational sleep-rhythm tool. It is not a medical device and does not diagnose or treat any condition. Talk to a clinician about persistent sleep problems." Other pages do not repeat this footer.

**States:** first-day (no logs) shows the Tonight window and the focus card with the first suggestion; storage failure shows the inline danger callout with Retry; timezone change notice remains dismissible.

**Sleep log sheet:** kind segmented (Night / Nap), start and wake time fields, quality 1 to 5, awakenings stepper, note (140 char max). Save is primary. The dialog and sheet must be fully opaque (surface `#12121a`), never transparent.

### 6.3 Plan (`/plan`)

**Purpose:** the personalized REM improvement plan and the recommendation library.

**Sections:**

1. Header: Bricolage display h1 "Your REM plan", confidence chip ("Provisional" until 7 logged nights, then "Personalized"), one-sentence status, and a **Return to homepage** secondary button (top-right on desktop, below the title on mobile) that navigates to `/today`.
2. **What supports REM** (collapsed by default): three plain lines: "Enough total sleep, usually 7 to 9 hours"; "A regular sleep and wake window"; "A clock that gets light in the morning and less at night, with less alcohol in the evening." Footnote line in 12px: "Somnia doesn't measure REM. This plan targets the behaviors linked with REM-protective sleep." Link to Evidence.
3. **What shifts your clock:** three compact cards (Light, Timing, Wind-down) moved here from the Rhythm Clock screen, with no links out (you are already on the plan page).
4. **This week's focus (one focus at a time):** at most one active experiment card. Title, evidence badge (A/B/C), why, "How" line with the exact action and time, 7-day progress dots, x of 7 days, today's check-in (**Done today**, reversible via toast Undo; auto-measured experiments show "Tracked automatically"). **Remove** sets the experiment to dismissed with an Undo toast so another can be chosen. With a focus active, library add buttons are disabled with "Finish or remove your current focus first."
5. **More plans you can add:** visible compact list directly on this page (not hidden in a disclosure): every suggested experiment as a row with title, grade badge, two-line why, and **Add to plan**. When a focus is active the buttons are disabled and the helper reads "One focus at a time. Finish or remove your current focus to add another."
6. **Recommendation library:** lives inside one collapsed disclosure ("Recommendation library · 9 plans") so the page opens calm. Inside: the Grade A foundation row, then areas Morning, Day, Evening, Night; each row is a disclosure: title, evidence badge, status pill (Suggested / Active / Done / Dismissed). Expanded: why, how, evidence grade + source links. Action: "Add to my plan" (disabled while a focus is active, with the inline reason). If already active, show "In your plan".
7. **Measured, not guessed** (footer note): "Somnia uses self-reported sleep and your schedule. It doesn't measure sleep stages or diagnose conditions." Link to Evidence.

**States:** provisional (no or few logs, rationale says "based on your onboarding answers"); report-ready callout at top when a report is unread; if all recommendations done or dismissed, empty state "Nothing active. Add a new experiment when you're ready." with a "Show suggestions" action.

### 6.4 Planner (`/planner`)

**Purpose:** the fast answer to "I want to sleep at 3 pm" (and "I need to wake at 7").

**Mobile layout:**

1. Bricolage display h1 "Sleep planner". Sub: "Tell me when you want to sleep, or when you need to wake up."
2. Mode segmented control: **Sleep at** | **Wake at**.
3. Time field (large, 24px text) with explicit AM/PM, quick chips "Now" and "In 1 hour" (the second only in Sleep at mode), and resolved date line "Today" / "Tomorrow" / weekday.
4. In Sleep at mode: intent segmented control **Auto · Nap · Main sleep** (default Auto, helper line explains what Auto chose: "Auto: this is a nap time for you").
5. Results stack (recomputed on change with 150ms debounce, no submit button, results announced via `aria-live="polite"`). **Only the single recommended result card is visible by default**; everything else sits behind one "Show other options" disclosure:
   - Primary result card: `--surface`, 16px radius, top label ("Recommended nap" or "Recommended wake time"), big time (32px tabular, e.g., "4:45 pm"), duration line ("About 1 h 45 m in bed, about 90 min asleep"), one-line reason ("One full 90-minute cycle gives your brain a chance to reach REM in the final part."), tag chip ("REM window: likely in final third" or "REM: not expected"), and the caveat callout if any.
   - Secondary option cards and the "Need a full night starting at …?" line, inside the closed "Show other options" disclosure with the calculation notes.
   - "Tonight's window" link: "Set 11:15 pm to 7:00 am as tonight's window" only when results are within the user's normal day? Keep the planner focused: a secondary "Add to calendar" downloads `.ics` for that nap/sleep block. No hidden state change.
   - Day-time main-sleep caveat: when intent is main sleep outside the night window: warning-soft callout "A main sleep from 3:00 pm runs against your body clock. Choose this only if daytime sleep is required by your schedule." with a ghost "Treat as a nap instead".
   - Late-nap caveat: when a full-cycle nap ends within 4 hours of target bedtime: info callout "This nap ends close to your bedtime. The 20-minute reset is less likely to steal your sleepiness tonight." and the quick reset card gets the "Recommended" label instead.
   - Notes list: wake anchor reminder ("Your wake anchor is 7:00 am"), and for wake-at mode the bed window options (6 cycles, 5 cycles recommended, 4 cycles) with what each means.
6. Footer note: "Based on a 90-minute sleep cycle and your 15-minute fall-asleep estimate. Individual nights vary." Link: "How we calculate this".

**Worked example rendered (Sleep at, 3:00 pm, Auto -> nap, anchor 7:00 am, bedtime 11:15 pm, latency 15):**

- Primary: **Nap, one full cycle**. A full cycle is primary when it ends at least 4 hours before target bedtime. At 4:45 pm with an 11:15 pm bedtime it ends 6 h 30 m before bed, so the full cycle leads. Copy: "Lights out 3:00 pm · Alarm 4:45 pm · About 1 h 45 m in bed, about 90 min asleep. One full cycle gives you a chance to reach REM in the final third. Expect up to 15 minutes of grogginess after waking."
- Secondary: "Quick reset · Alarm 3:20 pm · 20 minutes in bed. A short nap limits grogginess and takes the edge off sleepiness."
- Under a "Need a full night starting at 3 pm?" disclosure: "9:15 pm (4 cycles, 6 h 15 m in bed) · 10:45 pm (5 cycles, 7 h 45 m in bed) · 12:15 am (6 cycles, 9 h 15 m in bed). A main sleep that starts at 3 pm goes against your body clock unless you work nights or your schedule requires it."
- If the user taps the "Main sleep" override, that disclosure becomes the main result with the circadian warning callout.

**Wake-at mode example (7:00 am, latency 15):** Recommendation card "Lights out 11:15 pm" (5 cycles, 7 h 45 m in bed, about 7 h 30 m asleep), alternatives 9:45 pm (6 cycles, 9 h 15 m in bed) and 12:45 am (4 cycles, 6 h 15 m in bed). If the computed bedtime already passed today, show "Tonight" only when wake is tomorrow; show "Tomorrow night" otherwise with clear labels.

**States:** past time resolves to next occurrence with the date label; invalid typed text shows inline error "Add a time like 3:00 pm"; DST edge times resolve with a one-line note when a clock time is skipped or repeated ("2:30 am doesn't exist on this date in your timezone; using 3:30 am").

### 6.5 Rhythm: Clock (`/rhythm`)

**Purpose:** teach the user's circadian rhythm relative to their own schedule.

**Sections:**

1. Bricolage display h1 "Your rhythm". Sub: "Your clock is set by light, timing, and habit. Here's what a steady day looks like for you."
2. Segmented control: Clock | Consistency | Patterns | Reports.
3. RhythmDial with layer chips and the anchor in the center. Below the dial, the interactive detail row (e.g., "Melatonin rises around 9:15 pm: about 2 hours before your target bedtime. Dim lights and wrap up screens before this line."). Then a compact "Your rhythm now / Your target rhythm" row: habitual 7-night median sleep start, wake time, and midpoint beside target bedtime, wake anchor, and target midpoint. With fewer than 3 logged nights, "Your rhythm now" reads "Log 3 nights to see your usual timing."
4. **Your body-clock markers** list (4 items, each a small card row): Morning light window (wake anchor to +60 min, accent icon), Melatonin rise (target bedtime minus 2 h, info), Core temperature low (wake anchor minus 2 h, info), Wake-up alertness rise (wake anchor, accent). Each has a "What this means" one-liner and a time range. Note under list: "These are estimated from your schedule, not measured. Real timing varies between people by 1 to 2 hours."
5. Link row: "See your progress" and "Read your latest report" (or report-ready state). The "What shifts your clock" cards have moved to Your REM plan page; Clock no longer shows them.

**States:** baseline schedule comes from onboarding before any logs; after logs, copy notes "Your usual sleep start is 11:40 pm (7-night median)". Screen-reader text list duplicates all dial info. Reduced motion: no dial animation.

### 6.6 Rhythm: Progress (`/rhythm/progress`)

**Sections:**

1. **Regularity score card:** big value (e.g., "74 / 100"), band label "Steady", delta vs previous 7 days ("+6 vs last week") when data allows, one-line meaning ("You're asleep and awake at about the same times each day."). "How this works" disclosure explains SRI in plain language and shows the formula reference (Phillips et al., 2017). Fewer than 3 logged nights: "Baseline building: log 3 nights for a score." with progress.
2. **Two key stats** (2-column grid): Wake-time spread and Sleep midpoint. The other four (social jetlag, nights in window, logging streak, anchor streak) sit inside a collapsed "More stats" disclosure so the screen stays light.
3. **NightTimingChart** (14 nights) with target band, legend, "Show as table".
4. **LoggingHeatStrip** (28 days) with legend "Logged / On window / No log".
5. **8-week trend:** TrendLine of regularity score across stored weekly reports (hidden until 2+ reports exist).
6. Empty state: illustration-free; "Your timing picture appears here after a few nights. [Log last night]" .

### 6.7 Rhythm: Patterns (`/rhythm/patterns`)

**Purpose:** record unusual events and explain detected patterns.

**Sections:**

1. Header with "Log unusual event" secondary button (opens sheet).
2. **Unusual patterns** feed: newest first, max 2 visible then "Show all patterns" (ADHD-friendly: the most important signal first). Each pattern card: severity icon (info, notice, flag using info/warning/danger tokens + text label, never color alone), title ("Bedtime drifted later"), evidence line with numbers ("3 of the last 7 nights started more than 2 hours after your 7-night median of 11:40 pm"), one suggestion ("Pick a consistent lights-out alarm for the next 3 nights"), and actions "That's true" (confirm) / "Not for me" (dismiss). Dismissed patterns hide for 14 days; confirmed patterns collapse to a single line with a check.
3. **Event journal:** list of day events grouped by date, each row shows type icon, time, optional amount/note, edit/delete. Empty state: "No events logged. Add caffeine, alcohol, stress, travel, illness, or a shift to see what lines up with your sleep."
4. **Event sheet:** type chips (Caffeine, Alcohol, Exercise, Screen time, Late meal, Stress, Travel, Illness, Shift, Other), time field, optional amount/note (100 char max), Save. Naps are logged as sleep, not events.

**States:** no patterns yet: "Nothing unusual stands out yet. We check after each new log." Patterns need at least 4 logged nights for deviation rules and show rule thresholds in "How we spot patterns" disclosure.

### 6.8 Rhythm: Reports (`/rhythm/reports` and report detail)

**Archive:** list of week cards ("Sep 22 to 28", companion headline, Regularity value, duration, unread dot until opened). Empty: "Your first report arrives Monday after you've logged at least 4 nights." plus current count.

**Report detail (also linked from Today when ready):**

1. Top bar: back to Reports, week range, "Copy summary" ghost button (copies plain text; toast "Summary copied").
2. The companion (160px, `cheering` or `calm`) + Bricolage headline: e.g., "A steadier week, with two late nights." The companion is decorative here; the headline is real text.
3. Three stat blocks inline (not a hero tile): Mean sleep duration ("7 h 38 m", delta), Regularity ("76 / 100", delta), Nights in window ("5 of 7"). Include nights logged out of 7.
4. **Sleep duration trend** mini bars (one per night, 7 bars) with 7 to 9 hour target band, direct labels on hover/focus; text summary line.
5. **What stood out:** top pattern card or "No unusual patterns this week."
6. **Experiments:** cards for experiments active that week. Each row: title, adherence ("5 of 7 days"), outcome chip: "You stuck with it" / "Partly" / "Not enough data" (never "failed"), and one observed association line or "Keep going to see a pattern." No causal claims.
7. **Next week's focus:** one suggested experiment card with "Add to my plan" (or "Already in your plan").
8. Footer: "Generated from your self-reported logs on [date]." (no repeated disclaimer). Data quality tag when partial ("4 of 7 nights logged; treat numbers as a sketch"). The REM-support parts list is collapsed behind "See the five parts".

### 6.9 You (`/you`) and sub-pages

**Rows grouped in sections:**

- **Profile:** display name (optional), timezone (auto-detected, read-only), time format (12h default, 24h). The unused temperature unit control is removed from the UI.
- **Your cloud:** companion name field (44px text input, max 24 characters, placeholder "your cloud") with helper "Leave blank and we'll call it your cloud." Live preview: the current companion line under a 96px companion updates with the chosen name. No other companion settings.
- **Schedule:** wake anchor (time), target bedtime window (derived, read-only with explanation), time to fall asleep, sleep need. Editing the anchor recalculates the plan; show an inline preview of the new window and a "Save changes" primary button only when dirty.
- **Backup and data (one merged section):** a quiet status block ("Everything is saved on this device. There is no account and nothing leaves your browser."), "Last backup: [date]", then buttons: **Export backup (JSON)**, **Import backup** (same dialog with Replace/Merge as before), and a row of ghost buttons: **Calendar file (.ics)**, **Export sleep logs (CSV)**, **Export events (CSV)** with one short helper line. Below a divider: **Reset app and replay onboarding** (secondary; confirm sheet; wipes IndexedDB, localStorage including tour keys, cache, and service worker, then returns to onboarding) and **Delete all data** (danger-outline; requires typing "DELETE"; offers export first). Helper text notes that `/?reset=1` also resets the app.
- **About:** Somnia version, "Evidence and references", "Privacy", "Terms of use" (short plain-language). The About footer states: "Educational tool. Not a medical device. Content self-reviewed, not externally clinically reviewed."
- `/you/evidence`: explainer of evidence grades, the reference list with anchors, the full disclaimer.
- `/you/privacy`: what is stored (on this device only), where (IndexedDB in this browser), what is never collected (no accounts, no servers, no trackers, no analytics), how to export/import/delete, the fact that data is not encrypted by the app and anyone with the unlocked device and browser can open it, and that the app makes no network requests carrying user data. No processor or third-party name is needed because there is no backend.

---

## 7. Responsive and platform behavior

- Design at 375 × 812 first, verify at 320, 390, 768, 1024, 1440.
- Touch: no hover-only content; tooltips open on focus/tap; sheets scroll internally; buttons stay reachable above the keyboard (form footers inside sheets scroll with content).
- Inputs are 16px minimum font size to prevent iOS zoom.
- On iOS standalone PWA, respect `env(safe-area-inset-bottom)` and do not cover the home indicator with the tab bar.
- Orientation: portrait primary; landscape phone keeps the bottom nav but allows horizontal two-column Today if width ≥ 700px.
- No horizontal overflow at 320px. Long timezone names and companion names wrap (`overflow-wrap: anywhere`).
- App reset: the first load of this build runs a one-time reset (`somnia.resetForTours.v1` in localStorage) so the new page tours can be seen from scratch; opening `/?reset=1` always wipes local data and restarts at `/welcome` with tours re-armed.
- Installability: manifest with name Somnia, short_name Somnia, `display: standalone`, theme_color and background_color `#08080d`, 192/512 maskable icons, apple-touch-icon. An inline install card appears on Today after the second visit, dismissed permanently via localStorage; never a blocking banner.
- Device-only behavior: no loading states wait on a network. A one-line device note in You explains that phone and laptop keep separate copies unless a backup file is exported and imported. GitHub Pages hosting later uses `<base>` `/somnia/`; client routes stay clean paths and the 404 fallback is handled by the build (see HANDOFF section 9), not by the design.

---

## 8. Accessibility

- Target WCAG 2.2 AA. All documented text pairs meet 4.5:1; large text and chart marks meet 3:1. Re-run contrast checks if any token changes.
- Keyboard: every interactive element reachable in visual order; visible focus; Escape closes sheets/dialogs; focus returns to trigger; route changes move focus to the h1; skip link to main content.
- Time inputs: labeled group with explicit AM/PM buttons, arrow-key behavior explained only if non-native; native time input is the fallback.
- Charts: SVG has `role="img"` and a dynamic `aria-label` summary; data also exposed as tables or lists; interactive marks are buttons with labels.
- Live regions: log confirmations, planner result updates, storage errors, backup import results, and report copy confirmation use `aria-live="polite"`; form errors use `role="alert"` and focus the first invalid field.
- Motion: `prefers-reduced-motion` removes companion loop, blinking, and reveal transitions; content is never gated on animation.
- Color is never the only signal: badges include text, metric deltas include arrow + sign, chart categories include labels/patterns in tables.
- Zoom: layout remains usable at 200% browser zoom and 320px width.
- Copy is written at a plain reading level (aim for grade 7 to 8). Health terms are defined on first use (REM, circadian, midpoint, SRI).
- Screen transitions: no autoplay audio, no flashing above 3 Hz.

---

## 9. Motion specification

| Moment | Motion | Reduced motion |
|---|---|---|
| Tab/segment change | Content fades in 200ms ease-out, translate 8px up | 100ms crossfade |
| Planner result recompute | Old result stays, new result fades/slides 8px in 200ms; height animates via layout-neutral reserve or auto-height crossfade | Instant text swap |
| Log sheet | Mobile slide up 250ms ease-out, backdrop fade 200ms; exit 150ms ease-in | Instant |
| Check-in "Done today" | Icon scales 0.9 -> 1 (150ms) + success tint; Undo toast 4s | Instant state change |
| Companion idle | 6s float + breathing loop; blink 160ms every 5 to 8s | Looping disabled, static face |
| Dial layer toggle | 200ms opacity fade of that layer | Instant |
| Report ready badge | One 200ms fade-in on next visit only | Instant |
| Toast | Fade + 8px rise 200ms, exit 150ms | Fade only |

No confetti, no bouncing numbers, no animated counters, no parallax, no load-in sequences.

---

## 10. Copy and microcopy

### 10.1 Principles

- Name the time and the action. "Lights out 11:15 pm" beats "Optimize your bedtime."
- State uncertainty where it exists: "estimated", "self-reported", "typically".
- Evidence is described with "linked with" or "associated with" unless it is guideline-level (7 to 9 hours, CBT-I).
- Never blame. No "You failed", "Streak broken", "Bad night", "You should have".
- No em dashes, no exclamation marks, no marketing buzzwords (optimize, hack, crush, unlock, supercharge, transform).
- Numbers: 12-hour clock in UI (`11:15 pm`), durations as `7 h 45 m` in stats and "about 7 and a half hours" in prose where friendlier. Use the user's 24-hour setting when chosen.

### 10.2 Buttons

"Log sleep" · "I'm awake" · "Going to sleep now" · "Add a sleep or nap" · "Done today" · "Not today" · "Add to my plan" · "Copy summary" · "Export backup" · "Import backup" · "Export sleep logs" · "Delete all data" · "Start using Somnia".

### 10.3 Error and empty states

- Time field: "Add a time like 3:00 pm." / "Add AM or PM so we know which 3 you mean."
- Wake before start: "Wake time needs to be after the time you fell asleep."
- Storage write failure: "Couldn't save to this device. Check that this browser has free storage space, then try again."
- Backup import: "That file isn't a Somnia backup, or it's from a newer version." / "Import complete. 42 records added, 7 updated."
- Offline note on Planner: works normally in all cases; footer note "Plans are calculated on this device."
- No logs: "Nothing logged yet. When you wake up, tap I'm awake and your rhythm starts taking shape."
- No score: "Baseline building. Three logged nights unlock your regularity score."
- No patterns: "Nothing unusual stands out yet. We check after each new log."
- No report: "Your first weekly report arrives after 4 logged nights."

### 10.4 Companion lines (default name: "your cloud"; deterministic catalogue, no guilt)

| State | Lines |
|---|---|
| calm | "I'm here. Your wake anchor is 7:00 am." · "One night at a time. Tonight's window opens at 11:15 pm." |
| bright | "Morning. A few minutes of daylight now helps set your clock." · "Good morning. Your anchor today is 7:00 am." |
| sleepy | "Late hour. Dim the lights and let's wind down." · "Lights out at 11:15 pm. I'll be here." |
| cheering | "Logged. Right inside your window." · "That's four nights in a row within your wake band, nicely done." · "Check-in saved. Small repeats are how timing sticks." |
| concerned | "Bedtime drifted later twice this week. Want to make lights-out the focus?" · "You've slept under six hours two nights running. Tonight, protect your window if you can." |
| thinking | "Reading your week." |
| report | "Your rhythm got steadier this week. Your sleep midpoint moved 18 minutes earlier." · "A mixed week: good regularity, two short nights. One change for next week." |
| flags | Clinical flag card is separate from the companion and always uses plain, non-alarming language: "Some of your answers are worth mentioning to a doctor or sleep clinician. Somnia can't diagnose sleep apnea or other conditions, and these problems are treatable." |

No random line selection: choose deterministically from the inputs, stable within a local day, so the app does not chatter or repeat when navigating.

---

## 11. Data visualization standards

- Chart library: none. Hand-built SVG components with shared helpers (scale, ticks, path builders) in `src/ui/charts/`. Keeps bundle small and accessible by default.
- One message per chart: the title states the finding ("Your bedtimes moved 47 minutes later on weekends"), not the variable name.
- Direct labeling for the latest or highlighted value. Legend visible when more than one series of the same shape exists.
- Axis labels carry units and local time; never rotated tick text; fewer ticks on mobile.
- Tooltips/details: tap or keyboard focus opens an inline detail row; hover shows it on pointer devices too. Every mark has a ≥ 44px hit area (use invisible hit rects for thin bars).
- Baseline: gridlines are `--line` at 60%, data marks at least 3:1 against background, text at least 4.5:1. No 3D, no gradients, no shadowed chart cards inside cards.
- Provide a "Show as table" disclosure for every chart, with `<caption>`, `<th scope>`, and local times. CSV export mirrors the table.
- Empty, partial, loading, and error states are designed for every chart (skeleton of the same height, message with retry).

---

## 12. Project anti-patterns (do not ship)

- Purple or indigo gradient sleep branding, star fields, crescent-moon logos as the main mark.
- Serif display fonts (Lora, Playfair), mint-green "wellness" palettes, amber-on-forest "calm app" colors, blush-cheek cartoon mascots.
- Emoji as icons or in companion lines. Lucide SVG only.
- Hero metric tiles, decorative gauges, or animated number counters.
- Glassmorphism, blurred cards as decoration, repeated diagonal-stripe backgrounds, gradient text, colored side-stripe borders.
- Card radius above 16px, nested cards, 1px border plus wide soft shadow on the same element.
- Tiny uppercase tracked eyebrow labels above every section; numbered section scaffolding where no sequence exists.
- Streak guilt, "Don't break your streak", lost-streak badges, confetti, loot-style rewards.
- Claims of measuring REM, sleep stages, or "hacking" REM; supplement recommendations; telling users to stop prescribed medication.
- Full-screen loading spinners; pages that render blank until animation finishes.
- Dead or "coming soon" controls for push notifications in v1.
- Light-theme remnants or a theme switcher; "Saved to cloud", sync, sign-in, or account UI; hard-coded companion names ("Cirrus" or any other) in labels or copy.
- Hover-only affordances, icon-only buttons without accessible names, color-only chart encoding.
- Modal-first design where inline disclosure or a sheet works.
- Fluid clamp headings, serif or display fonts in controls or labels, all-caps body copy.

---

## 13. Design QA checklist

- [ ] Tokens used (no raw hex in components); dark-only lavender-on-black token table is the only palette; no orange/vermilion, light-theme, or theme-switcher remnants; documented contrast pairs pass.
- [ ] The sleep log sheet and every dialog are fully opaque (computed background rgb(18, 18, 26)); no transparent sheet or empty-state duplication on Today.
- [ ] Every screen fits 320px to 1440px without horizontal scroll; bottom nav clears the safe area; inputs are 16px on mobile.
- [ ] All interactive states present: default, hover, focus-visible, pressed, disabled, loading, error.
- [ ] Focus order matches visual order; route changes move focus to h1; sheets trap focus, close on Escape, return focus.
- [ ] Charts have text summaries, table alternatives, keyboard-operable marks, and 3:1 marks.
- [ ] The companion is `aria-hidden`; every state has its line as real text; unnamed companion displays "your cloud"; idle motion stops under reduced motion.
- [ ] Planner 3 pm example matches USER_DECISIONS.md and HANDOFF.md exactly (4:45 pm primary, 3:20 pm secondary, 9:15 pm / 10:45 pm / 12:15 am under Main sleep).
- [ ] Copy has no em dashes, exclamation marks, guilt phrases, or medical claims; the disclaimer footer appears on Today only (not on Planner, Plan, Reports, or onboarding).
- [ ] ADHD-friendly checks: four primary tabs, one focus at a time, one primary action per Today and Planner view, no duplicate greeting; Today has no "More plans" block; Plan has Return to homepage, What shifts your clock, and the visible More plans list.
- [ ] First-run tours appear once on Planner and Rhythm, can be stepped/skipped/closed, and replay after Reset app or `/?reset=1`.
- [ ] Empty, loading, offline, partial-data, and error states exist for Today, Plan, Planner, Rhythm, Reports.
- [ ] No anti-pattern from section 12 present.
- [ ] Touch targets ≥ 44px with ≥ 8px spacing; time field usable one-handed; planner recompute does not move focus.
- [ ] Dark screenshots reviewed at 375px and 1280px before release; no light-mode screenshots or styles exist.
