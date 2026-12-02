# Changelog

All notable changes to Kinetic. Versions follow [Semantic Versioning](https://semver.org/).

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
