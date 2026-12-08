# Changelog

All notable changes to Kinetic. Versions follow [Semantic Versioning](https://semver.org/).

## [1.2.0] – 2026-12-08 · Refinement release

Refines 1.1.0 without removing any feature. Data saved by earlier versions is migrated automatically (store schema 1 → 2). See [TESTING.md](TESTING.md) for the QA report.

### Fixed (calculation audit)
- **Macros did not add up to the calorie target** (for example 2,852 kcal shown with macros worth about 2,858 kcal). The cause was rounding each macro separately. Protein and fat are now rounded first and carbohydrate is computed from the remainder, so the totals match exactly; a test checks this across body sizes.
- **Misleading energy figures early in the day.** Full-day resting energy (for example 1,840 kcal) was shown next to an active energy of 0, giving a large negative balance before any meal. Now:
  - resting energy is shown *so far* (pro-rated through the day when estimated), with the full-day estimate on a separate line
  - missing activity reads "Not recorded" instead of 0
  - the balance appears only after food is logged.
- **Adult equations were used for under-18s.** Resting energy now uses Schofield (1985), and daily needs use the IOM (2005) Estimated Energy Requirement with a growth allowance. Targets never go below estimated needs.
- **Averages treated missing water as zero.**
  - In Analytics, the weekly, monthly and yearly hydration bars counted days without logged water as 0 ml.
  - The training-day vs rest-day table did the same, and also included today's unfinished day.
  - Both now average logged days only, and the table excludes today.
- **"Hide calories" left calorie totals on saved meals** in Add food.

### Fixed (found by testing)
- **Light-theme contrast:** selected chips (4.38:1) and the energy colour (4.12:1) fell below WCAG AA. Their colours were darkened.
- **Empty meals could be "expanded"** and announced as expandable. The header is now disabled until the meal has food.
- **Offline cache misses.** The service worker could miss cached files when the server sent `Vary: Origin`, so some screens failed offline. Cache lookups now ignore `Vary`.
- **Accessible names did not include the visible text** on the date strip, the calendar, the "open calendar" button and the meal headers (WCAG 2.5.3, flagged by a newer axe-core).
- **Six known vulnerabilities in development tooling**, none in the shipped app. They were fixed by upgrading Vite 5 → 7, Vitest 2 → 4 and the React plugin 4 → 5; `npm audit` now reports 0.

### Added
- **New logo, app icon and design refresh:**
  - darker surfaces and subtle borders, consistent radii and tighter spacing
  - separate colours for protein, carbs and fat
  - blue-tinted selected states and a smaller plus-button glow
  - a week strip 35 % shorter (124 → 81 px, measured)
  - tablet two-column layout and a desktop side rail.
- **Dashboard:**
  - a "burned so far" vs full-day breakdown, and an "Estimated" badge style
  - training summary, upcoming sessions and next competition, and recovery shown only when data exists
  - competition-day mode, a welcome card, and customizable card order and visibility.
- **Nutrition:**
  - meal icons, collapsible meals with per-meal macro bars, and a hydration card
  - move an entry to another day
  - micronutrient coverage ("from X of Y foods")
  - neutral wording throughout.
- **Food search:** a source tag on every result (USDA, Open Food Facts, your food, recipe, your estimate), long names on two lines, more serving units (g, oz, ml for liquids), and a double-tap guard with undo.
- **Activity:**
  - row, team sport and HIIT types, and training vs race sessions
  - RPE and session-RPE load
  - swim distance in m or yd, pool length, stroke and live pace
  - planned sessions that feed the day's targets
  - Auto/Training/Rest/Race day type with explanation, and 4-week volume, frequency, swim distance and load trend.
- **Performance hub:** competitions with countdown, preparation checklist, a competition-day fuelling plan scaled to weight and start time, a weekly summary and sport-specific fuelling notes.
- **Settings:**
  - Profile photo, a separate Sport & training screen, and a "Nutrition & performance" screen that shows the calculation method.
  - "Hide calories and weight" mode.
  - New screens: privacy policy, help, changelog, account, and the last export date.
- **PWA:** PNG, maskable and Apple touch icons, nine iOS splash screens, and every build file precached for offline use. Pages load network-first so new deploys arrive, and a "new version ready, Reload" prompt appears.
- **Hosting:** the repository is on GitHub, and GitHub Actions tests, builds and deploys to GitHub Pages on every push to `main`.
- **Import validation:** dates and records are checked for every collection.

### Changed
- Rarely used screens load on demand.
- **Tests:** 60 unit tests (up from 42) and 99 browser checks (up from 81).

## [1.1.0] – 2026-12-02 · QA and polish release

Full quality-assurance pass. No features were removed. See [TESTING.md](TESTING.md) for the test report.

### Fixed
- **Out-of-range numbers could be saved silently.** A field showing "Enter a value from…" kept the previous valid value, so for example an age of 5 could be skipped past in onboarding and a 0-minute session submitted with the old 60. Invalid entries now clear the value, and onboarding disables Continue.
- **Demo weigh-ins overwrote real ones** and stayed behind after "Remove demo data". They are now flagged as simulated, never replace a real weigh-in, and are removed with other demo data.
- **Users under 18 could set a custom calorie target below maintenance.** Custom targets are now raised to estimated maintenance (2,000 kcal when body data is missing), with an explanation. Changing age to under 18 also replaces a weight-loss goal.
- **"Delete all data" overwrote the stored copy instead of removing it**, and after onboarding again the app reopened the old Data & privacy screen. The storage key is now deleted and navigation resets to Home.
- **Insights and analytics averages included today's unfinished day**, which dragged averages down. They now use completed days, with "Excludes today" shown.
- Under-fueling insight for an adult with a fat-loss goal now compares to the planned target, not to expenditure.
- Charts drew at a guessed width for one frame, which overflowed 320 px screens and logged SVG warnings. They now measure before first paint.
- Energy card numbers were clipped on 320 px phones; the ring now stacks above the breakdown below 380 px.
- Progress bars had no accessible names; 8 colour pairs failed WCAG AA contrast (light: secondary text, demo purple, energy orange, green; dark: white on blue buttons, blue on tinted badges).
- "1 entries" plural.

### Changed
- Removed the "Share anonymous usage stats" toggle, which had no effect.
- Home: "Balance so far" for today, analytics button uses a chart icon, meals use a utensils icon, Steps card opens manual entry directly.
- Insight wording reviewed against IOC, ACSM/AND/DC, ISSN and AASM guidance; sources are cited in `src/lib/insights.ts`. The HRV insight no longer recommends extra carbohydrate.
- Demo meals use quarter-serving portions sized for an athlete's intake.
- Larger chips (38 px), 12 px chart labels, pressed states on list rows and chips.

### Added
- Focus trap and Escape handling in sheets and dialogs; arrow-key navigation in segmented controls.
- Offline notice on Add Food; installable PWA (manifest, icon) with a service worker that serves the app shell offline.
- Per-date index for history screens and cached date formatters.
- End-to-end suite (`npm run e2e`, 81 checks) including axe-core accessibility scans; 9 new unit tests (42 total).
- `.env.example`, stricter `.gitignore`, `CHANGELOG.md`, `TESTING.md`.

## [1.0.0] – 2026-12-02 · First release
- Dashboard, food logging (USDA-based offline database, Open Food Facts, barcode, custom foods, recipes, saved meals), athlete performance mode, analytics, Apple Health / Garmin integration architecture with labeled demo mode, onboarding, settings, privacy tools, 33 unit tests.
- Issues found and fixed during 1.0 browser testing: toasts covered sheet buttons (moved to the top), chips overlapped in scrolling rows, a source badge overflowed the energy card, manual duplicate sessions were not detected, resting energy showed 0 without body data.
