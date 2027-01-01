# Somnia

**Sleep in step with your body.**

Somnia is a small, device-only web app for steadying your sleep-wake timing, planning sleep and naps, understanding your circadian rhythm, tracking consistency, noticing unusual patterns, and reading a simple weekly report. It is designed for ADHD users: one focus at a time, one primary action per screen, short copy, no streak guilt, and everything secondary tucked behind simple disclosures.

It is a progressive web app. Open it on a phone or laptop, install it to your home screen if you like, and use it offline. There are no accounts, no server, and nothing leaves your device.

---

## What it does

| Area | What you get |
|---|---|
| **Today** | Date and one greeting, tonight's wake anchor and lights-out window, one-tap **Going to sleep now** / **I'm awake**, one focus for the week, and an **Open your REM plan** button. Slim banners appear only when needed (clinician flag, backup reminder, unread report). |
| **Your REM plan** | One active focus at a time, **What supports REM**, **What shifts your clock** (light, timing, wind-down), a visible **More plans you can add** list, and a collapsed library of 9 evidence-graded experiments with sources. Return to homepage in one tap. |
| **Sleep planner** | "I want to sleep at 3:00 pm" gives a full-cycle nap alarm at **4:45 pm** and a 20-minute reset at **3:20 pm**, with main-sleep options in *Show other options*. Wake-at mode gives bedtimes for 4, 5, or 6 cycles. Add any option to your calendar as `.ics`. |
| **Rhythm** | A 24-hour dial with estimated markers (morning light, melatonin rise, core temperature low, alertness rise), **Progress** (Sleep Regularity Index, wake-time spread, midpoint, timing chart, 28-day logging calendar), **Patterns** (12 explainable rules plus an event journal), and **Reports** (weekly snapshots). |
| **Companion** | "Your cloud", named by you in You (defaults to *your cloud*). A small cloud character with deterministic, non-judgmental lines. No chat, no LLM. |
| **Data** | Everything is stored in this browser's IndexedDB. Export or import a JSON backup (merge or replace), download `.ics` calendar files, export CSV logs and events, reset the app, or delete all data. |

First-time tours introduce the **Planner** and **Rhythm** pages on first open. They replay whenever you reset the app.

## ADHD-friendly by design

- **Four primary tabs:** Today, Planner, Rhythm, You. The full REM plan is a secondary page opened from Today.
- **One focus at a time:** at most one active experiment. The library stays collapsed until you want it.
- **One primary action per view:** Tonight has one main button; the planner shows one recommended result.
- **Progressive disclosure:** alternate planner options, extra stats, full pattern lists, and REM score parts wait behind small disclosures.
- **No guilt:** no broken-streak shaming, no confetti, no red "failed" states. Off-window nights get calm, neutral copy.
- **Forgiving input:** logging takes seconds; a manual add opens a compact sheet; an unfinished sleep session can be finished or discarded.

## Design: Signal, lavender on black

One dark theme, high contrast, tight geometry, opaque dialogs.

| Token | Value | Use |
|---|---|---|
| Background | `#08080d` | Page, near-black with a lavender tint |
| Surface | `#12121a` | Cards, sheets, dialogs |
| Ink | `#f1eff6` | Text (12.2:1 on background) |
| Primary | `#bda6ff` | Buttons, active states, sleep marks |
| Link / focus | `#d5c0ff` | Links, active nav, focus ring |
| Data marks | `#92b0f1`, `#de96e2`, `#ff95b2` | Naps, REM, alerts |

Typography: **Bricolage Grotesque** for headings, **Archivo** for UI and body, **IBM Plex Mono** for clock readouts and data. No serif.

The tokens live in `src/ui/tokens.css`; `tests/unit/tokens.test.ts` recomputes and enforces every documented contrast pair.

## Privacy

- No accounts, no backend, no analytics, no trackers, no network requests carrying your data.
- Data stays in IndexedDB on the current device; phone and laptop keep separate copies unless you move a JSON backup file between them.
- The app is not encrypted beyond your browser and device protections. Anyone with the unlocked device and browser profile can open it.
- **Reset app** in You clears logs, events, plan, settings, reports, and tour progress on this device and returns to onboarding. Opening `?reset=1` (for example `/somnia/?reset=1` on GitHub Pages) does the same.

## Run locally

Requires Node 22 and npm.

```bash
npm install
npm run dev            # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Local dev server |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint over `src` and `tests` |
| `npm test` | Vitest: domain, data, token contrast, and component tests |
| `npm run test:e2e` | Playwright smoke journeys on desktop and mobile viewports (uses the installed Chrome channel; no browser download) |
| `npm run build` | Type-check and production build at base `/` |
| `npm run build:pages` | Production build for GitHub Pages at base `/somnia/`, including `404.html` |
| `npm run verify:pages` | Checks base-prefixed assets, manifest, and deep-link fallback |

## Deploy to GitHub Pages

The repository is prepared for GitHub Pages:

- Repo name `somnia` gives the base path `/somnia/`. If you rename the repo, update the base path in `scripts/build-pages.mjs` and `scripts/verify-pages-build.mjs`.
- `.github/workflows/deploy.yml` builds with `npm run build:pages` and deploys the `dist` folder using GitHub Actions.
- In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**, then push to `main` (or run the workflow manually).
- The app is then available at `https://<your-username>.github.io/somnia/` and can be added to a phone home screen.

## Project documents

| File | Contents |
|---|---|
| [`USER_DECISIONS.md`](USER_DECISIONS.md) | Product decisions, scope, safety, privacy, risks, and resolved questions |
| [`DESIGN.md`](DESIGN.md) | Design system, tokens, components, screen specs, accessibility, copy, anti-patterns |
| [`HANDOFF.md`](HANDOFF.md) | Build contract: architecture, data model, algorithms, tests, milestones, QA |

## Disclaimer

Somnia is an educational sleep-rhythm tool for adults 18 and over. It is not a medical device and does not diagnose or treat any condition. It does not measure REM sleep or sleep stages. Talk to a clinician about persistent sleep problems. Content was self-reviewed and not externally clinically reviewed.
