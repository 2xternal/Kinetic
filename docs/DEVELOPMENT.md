# Kinetic · Development summary

This file records how Kinetic was built and refined, as evidence of the development process. It lists what was done, in order, and what could not be done or verified. Test results are in [TESTING.md](../TESTING.md); feature changes are in [CHANGELOG.md](../CHANGELOG.md).

## Timeline

| Date | Version | What happened |
|---|---|---|
| 2 Dec 2026 | 1.0.0 | First build: dashboard, food logging with an offline USDA-based database and Open Food Facts, athlete mode, analytics, onboarding and settings. The integration architecture for Apple Health and Garmin was built behind a labelled demo mode, plus unit tests and documentation. |
| 2 Dec 2026 | 1.1.0 | Quality-assurance release. Code review plus an 81-check browser suite found and fixed 30 issues (see [docs/testing-1.1.0.md](testing-1.1.0.md)). |
| 8 Dec 2026 | 1.2.0 | Refinement release (below). The GitHub repository was set up and deployed to GitHub Pages. |

## 1.2.0: steps taken

1. **Backup and baseline.** I archived the 1.1.0 source before making changes and continued from its git history, so no part of the app was rebuilt from scratch.
2. **Repository and hosting.**
   - The owner created a public GitHub repository and gave access. A public repository is required for free GitHub Pages.
   - A GitHub Actions workflow was added to test, build and deploy on every push to `main`.
   - The owner switched the Pages source to GitHub Actions; the first deploy (1.1.0) succeeded.
3. **Calculation audit.** I traced the reported issues to their causes in the code:
   - macros adding to about 6 kcal more than the target (separate rounding)
   - a full-day resting energy shown next to 0 kcal activity (missing data stored as 0)
   - adult equations used for under-18s
   - water averages counting missing days as 0.

   Each was fixed and covered by a unit test.
4. **Feature refinement.** The design refresh and new logo came first. Then the dashboard, nutrition, food search, activity (RPE, swimming detail, planned sessions), the Performance hub, settings, analytics and the PWA, in that order. See the changelog.
5. **Testing.**
   - The unit tests grew from 42 to 60 and the browser suite from 81 to 99 checks.
   - Every failure was investigated. Five were real product bugs (two contrast failures, an empty meal announced as expandable, an offline cache miss, and accessible names that didn't match visible text); the rest were outdated test selectors.
   - All of them were fixed and the suite re-run. The run history, including failing runs, is in TESTING.md.
6. **Dependency audit.** `npm audit` found 6 vulnerabilities in development tools (none in the shipped app). I upgraded Vite, Vitest and the React plugin, then re-ran all tests. The audit now reports 0.
7. **Documentation:** README, CHANGELOG, QA report, this summary, and screenshots generated from the production build with fictional demo data.
8. **Push and deploy.** Before pushing, the CI steps (`npm ci`, `npm test`, `npm run build`) were run on a clean clone; then `main` was pushed and the Actions run watched (see *Deployment record*).

## Decisions and why

- **A web app (PWA) instead of a native iOS app.** The development environment cannot build or sign iOS apps. A PWA installs from Safari to the Home Screen, works offline and can be hosted for free. The calculation and data code has no browser dependencies, so it can move into a native app later.
- **No live Apple Health or Garmin data.** A website cannot access HealthKit, and Garmin requires developer approval plus a server holding a secret. The app says this plainly, and the demo mode labels all simulated data as "Simulated".
- **Evidence-based numbers only.** Equations and guidance cite their sources in the README:
  - Mifflin-St Jeor 1990, Schofield 1985 and IOM 2005 for energy
  - Foster 2001 for session load
  - ACSM 2016, IOC 2018 and ACSM 2007 for fuelling and fluids

  Estimates are labelled as estimates, and guidance as not medical advice.
- **Safety for young athletes.** Users under 18 get youth equations and are never given a deficit, with neutral wording throughout. The hide-calories mode is available to everyone.
- **Privacy.** The public repository holds source code only: no personal profile, no health data, no credentials. App data never leaves the device.

## Deployment record

| Item | Result |
|---|---|
| Commit | `f89468d` "Kinetic 1.2.0: refinement, calculation audit, youth safety, PWA" pushed to `main` on 8 Dec 2026 at 20:12 UTC |
| GitHub Actions run | 48151099949 · job *test-and-build*: success (npm ci, 60 unit tests, build) · job *deploy*: success, 20:13:30 UTC |
| GitHub Pages deployment | 8390103140 · state *success* · URL reported by GitHub: https://2xternal.github.io/Kinetic/ |
| Live site loaded by the developer tools | **No.** The development environment's network proxy refuses connections to `github.io` (HTTP 403), so the live page must be opened in a normal browser to confirm it. |

Later commits that only change documentation are deployed the same way.

## What still needs a human to check

- Open the live site on an iPhone (Safari) and a computer. Add it to the Home Screen, and confirm it opens full screen and works offline. The development environment cannot reach `github.io`, so this was not checked by the developer tools.
- Try the app with real users, including a young athlete with a parent, coach or dietitian, and note any confusing wording.
