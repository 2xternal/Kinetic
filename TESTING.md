# Kinetic 1.2.0 · QA report

Date: 8 December 2026. Every result below comes from a test that was actually run, and the numbers are copied from the test output. Anything that could not be tested in this environment is listed under [Not tested](#not-tested) and is **not** counted as a pass. The 1.1.0 report is kept in [docs/testing-1.1.0.md](docs/testing-1.1.0.md).

## Summary

| Check | Result (final run, on the final code) |
|---|---|
| Unit tests (Vitest 4, jsdom) | **60 of 60 pass** (42 carried over from 1.1.0, 18 new) |
| Browser suite (Playwright 1.63 + Chromium, production build) | **99 of 99 pass**; see [run history](#run-history) for the earlier failing runs |
| Accessibility (axe-core 4.14, WCAG 2 A/AA rules) | 12 scans (6 screens × light and dark): **0 issues of any severity** |
| TypeScript strict type check | Pass, 0 errors |
| ESLint | 0 errors, 15 warnings (React Fast Refresh hints about files that export helpers alongside components, and hook-dependency hints; no runtime effect) |
| `npm audit` | **0 vulnerabilities** (production dependencies were already at 0; 6 in development tooling were fixed by upgrading) |
| Production build | Pass. Main JavaScript 349 kB (110 kB gzipped), CSS 25 kB (6 kB gzipped), plus on-demand chunks for Analytics, Performance, Integrations and Info |
| GitHub Actions (test, build, deploy) | **Success** (run 48151099949); live page not loadable from this environment, see [Deployment](#deployment) |

Commands: `npm test`, `npm run typecheck`, `npm run lint`, `npm run e2e` (builds, serves the production build, runs the suite, writes `e2e/results.json` and screenshots to `e2e/screenshots/`, both git-ignored).

**Test environment.** The tests ran on Linux with Node 22 and headless Chromium. They used viewports of 320, 390, 768 and 1280 px, in both light and dark colour schemes. Outbound internet was blocked in this environment, so Open Food Facts could not be reached; that is how the failure and offline paths were tested.

## How the work was done

1. **Backed up first.** The 1.1.0 source was backed up (`kinetic-v1.1.0-pre-1.2-backup.tgz`), and work started from the 1.1.0 git history. Nothing was rebuilt from scratch.
2. **Calculation audit by reading the code.** I traced the two reported problems (macro totals vs calorie target, and resting vs active energy) to their causes before changing anything.
3. **Implemented the refinements.** The 42 existing unit tests were kept passing throughout, and 18 new tests were added for the new calculations and store actions.
4. **Extended the browser suite** from 81 to 99 checks to cover the new features. I ran it, fixed what it found, and re-ran it.
5. **Upgraded the development tooling** to clear `npm audit`, then re-ran everything. The newer axe-core found an accessibility issue the older one did not report, so I fixed it and re-ran.
6. **Reviewed screenshots** of every main screen in both themes.

## Issues found and resolved

### From the calculation audit (found by reading the code)

| # | Issue | Cause | Fix | Verified by |
|---|---|---|---|---|
| 1 | Calorie target 2,852 kcal while the macros added up to about 2,858 kcal | Protein, carbohydrate and fat were each rounded separately, so the rounding errors added up (up to ±6 kcal) | Protein and fat are rounded first, and carbohydrate is computed from the remaining energy. Target and macro energy now match exactly; a custom calorie target is kept exactly, with macro energy within 2 kcal | Unit test across many body sizes; Settings shows both values |
| 2 | Resting 1,840 kcal next to active 0 when no activity was recorded, giving a large negative "balance" early in the day | Full-day resting energy was compared with intake so far, and missing activity was stored as 0 | Resting energy is shown *so far*: an estimate is pro-rated by the time of day, while device values are used as reported. The full-day estimate is on its own line. Missing activity reads "Not recorded", and the balance waits for food | Unit tests (pro-rating, null activity, null balance); browser check that Home shows "Not recorded" |
| 3 | Under-18 energy needs came from adult equations (Mifflin-St Jeor × activity factor) | No youth-specific method | Schofield (1985) resting energy, and IOM (2005) EER for daily needs with a growth allowance. Never below estimated needs, including on rest days in athlete mode | Unit tests against hand calculations (below); browser check of the under-18 floor |
| 4 | Missing water treated as 0 ml in averages | Two places averaged days without logged water as 0 ml: the weekly, monthly and yearly hydration bars in Analytics, and the training vs rest table, which also included today's unfinished day | Only days with water logged are averaged; the table excludes today | Code review |
| 5 | Saved meals still showed calories in "Hide calories" mode | The Add food saved-meal list did not read the setting | Respects the setting | Code review |

### Found by the browser suite

| # | Failing check | Run | Cause | Kind | Fix |
|---|---|---|---|---|---|
| 6 | Accessibility · light · add, light · activity | 1 | Selected chips (#1a5fe6 on #dee6f6, 4.38:1) and the energy colour on secondary cards (4.12:1) were below the 4.5:1 AA minimum | **Product bug** | Light accent #1554d1 and energy #b83a0a |
| 7 | Navigation (2), Dashboard (2), Settings (2) | 1 | Test selectors still pointed at 1.1 labels, for example the header "Today" became "Kinetic" and the Profile rows were reorganized | Test script | Selectors updated to the new labels |
| 8 | Nutrition · meal cards collapse and expand | 2 | An empty meal's header was disabled yet still announced as expandable, so the test clicked it | **Product bug** | `aria-expanded` is set only when the meal has food |
| 9 | Activity · RPE changes session load | 2 | The test picked the wrong swim session | Test script | Session looked up by its distance |
| 10 | PWA · every chunk is precached | 3 | The server sends `Vary: Origin`, so cache lookups for module scripts missed and some screens would fail offline | **Product bug** | `ignoreVary` in the service worker |
| 11 | Accessibility · 8 scans (after upgrading axe-core to 4.14) | 6–8 | Accessible names didn't contain the visible text (WCAG 2.5.3 Label in Name): date-strip days, month-calendar days, the "open calendar" button and meal headers | **Product bug** | Names now start with the visible text, for example "M 7, Monday, December 7, 2026" and "Today, open calendar". Meal headers use their visible text plus a hidden item count |
| 12 | Build after the tooling upgrade | 5 | Vitest 4 moved its config types to `vitest/config` | Build config | Type reference updated |

### Found by visual review and measurement

| # | Issue | Fix |
|---|---|---|
| 13 | The first version of the new logo read as "K-" | Redrawn with motion lines on the left |
| 14 | The week strip was only 26 % shorter after the first pass (124 → 92 px); the brief asked for about 35 % | Tighter padding and day cells: **124 → 81 px, 35 % shorter** (measured with the same script on the 1.1.0 and 1.2.0 builds at 390 px) |
| 15 | Full-page screenshots placed the fixed tab bar mid-page | Documentation screenshots are taken at phone size (`scripts/screenshots.mjs`) |

### Dependency audit

`npm audit` before: 6 findings (2 critical, 1 high, 3 moderate), all in development tooling (Vitest 2 and its worker pool, the Vite 5 dev server, and esbuild). None of these ship to users: `npm audit --omit=dev` already reported 0.

The fix was an upgrade to Vite 7.3, Vitest 4.1 and @vitejs/plugin-react 5.2. After it, `npm audit` reports **0**, and all unit and browser tests were re-run and pass. `.npmrc` sets `legacy-peer-deps=true` because npm 10 failed to resolve Vitest 4's optional peer packages without it. The CI run uses the same setting.

## Run history

Each full run of the browser suite during this release:

| Run | Time (UTC) | Result | What happened next |
|---|---|---|---|
| 1 | 19:34 | 73 / 81 | Fixed 2 contrast bugs and stale selectors (#6, #7) |
| 2 | 19:37 | 94 / 96 | Fixed the empty-meal bug and the test lookup (#8, #9) |
| 3 | 19:45 | 98 / 99 | Fixed the offline cache bug (#10) |
| 4 | 19:49 | 99 / 99 | Then upgraded development tooling |
| 5 | about 19:52 | build failed | Vitest 4 config type (#12) |
| 6 | 19:53 | 91 / 99 | Newer axe-core flagged Label in Name (#11) |
| 7 | 19:57 | 93 / 99 | Date buttons still failing: visible text "M7" vs name "M 7" |
| 8 | 19:59 | 97 / 99 | Meal headers remaining |
| 9 | 20:02 | 99 / 99 | Then changed the saved-meal calories (#5) |
| 10 | 20:10 | 99 / 99 | Then removed an unused download path that only applied to the old hosted preview |
| 11 | 20:52 | **99 / 99** | Final run on the final code (60/60 unit tests also re-run) |

## Browser suite results (run 10, 20:10 UTC; run 11 gave the same 99/99)

### Onboarding (6/6)

- ✅ welcome screen renders with Get started
- ✅ invalid age disables Continue and explains why
- ✅ under-18 sees growth note and no weight-loss goal
- ✅ back button and skip work
- ✅ minor profile stored without a deficit goal
- ✅ full onboarding (adult) with all fields

### Navigation (2/2)

- ✅ all five tabs open and mark the current tab
- ✅ every Profile row opens its screen and Back returns · _16 rows_

### Food (15/15)

- ✅ search → detail → add, with exact calories for 1 cup and 2 cups of rice · _logged in 1046 ms of scripted interaction_
- ✅ switching serving to grams keeps the same amount and recalculates
- ✅ one-tap quick add from results
- ✅ custom food: rejects mismatched label, then creates and logs
- ✅ empty name is rejected
- ✅ quick add one-off entry without saving
- ✅ recipe builder creates a per-portion food · _portion 129 g = 185.2 kcal_
- ✅ barcode: invalid number rejected, unreachable database falls back to manual creation
- ✅ favorites, recent and frequent lists
- ✅ Nutrition log: edit quantity, delete with undo, duplicate
- ✅ move an entry to another meal
- ✅ save a meal, log it again, delete the saved meal
- ✅ micronutrient breakdown toggles
- ✅ a double tap does not log the same food twice
- ✅ food rows show the data source

### Dashboard (6/6)

- ✅ calories on Home equal the sum of logged entries · _2482 kcal_
- ✅ water add and undo
- ✅ manual steps from Home show a Manual source
- ✅ resting energy without device data is labeled Estimated
- ✅ date strip, calendar and Today button change the day
- ✅ quick log chip re-logs a recent food

### Design (1/1)

- ✅ weekly date strip height at 390 px (measured) · _81 px_

### Activity (10/10)

- ✅ log a session with an estimated calorie value · _634 kcal for 60 min moderate run at 72 kg_
- ✅ an overlapping duplicate session is blocked
- ✅ invalid duration is rejected
- ✅ second session on the same day, then edit and delete with undo
- ✅ day type override changes the energy target · _training 2788 vs rest 2330 kcal_
- ✅ fueling cards and pre/post-workout logging links
- ✅ swim with distance, pool and stroke shows pace per 100 m · _Swim · 40 min 12:00 PM · Moderate · 2,000 m · 2:00/100 · Butterfly · 50 m 350 kcal Manual_
- ✅ RPE is stored and changes session load
- ✅ plan a session, see it on Home, then mark it done
- ✅ a planned session in the past cannot be created

### Athlete (2/2)

- ✅ competition: countdown, checklist persists, race-day plan scaled to weight · _countdown 10 days; 06:00 Pre-event meal with about 72–216 g of carbohydrate (1–3 g/kg), low in fat and fibre, foods you have tried in training._
- ✅ a competition today turns Home into competition-day mode

### Nutrition (3/3)

- ✅ meal cards collapse and expand · _Lunch_
- ✅ move an entry to the previous day
- ✅ hydration card: add, total and undo

### Settings (10/10)

- ✅ hide calories removes calorie numbers and balance from Home
- ✅ dashboard cards can be hidden and reordered · _Macronutrients → Fuel and energy_
- ✅ profile photo upload is resized and stored locally
- ✅ privacy policy, help, what’s new and account screens open
- ✅ appearance: light, dark and system apply
- ✅ imperial units change displays, not stored values
- ✅ custom targets apply and reset
- ✅ under-18: custom deficit target is raised to maintenance · _1,600 requested → 3,180 kcal applied_
- ✅ notification preferences toggle and persist
- ✅ privacy toggles control what is stored

### Integrations (6/6)

- ✅ real Apple Health connect explains why it is unavailable (no fake success)
- ✅ demo Garmin data is labeled Simulated and re-sync adds nothing new · _Demo sync: 0 new, 8 updated, 0 duplicates skipped_
- ✅ second simulated device does not duplicate sessions · _72 sessions before and after_
- ✅ source priority can be reordered
- ✅ simulated data is labeled on Home and Activity
- ✅ disconnect with data removal deletes only that device’s records

### Analytics (4/4)

- ✅ every range renders charts
- ✅ custom range rejects a start after the end
- ✅ body weight: add, reject impossible value, delete
- ✅ calendar day opens that day in Nutrition

### Privacy (4/4)

- ✅ export downloads a JSON file with all records · _kinetic-export-2026-12-08.json, 11 entries_
- ✅ import rejects a foreign file
- ✅ remove demo data keeps the user’s own entries
- ✅ import restores an export after delete all

### Persistence (1/1)

- ✅ data survives closing and reopening the app · _11 entries, 4 sessions restored_

### Robustness (3/3)

- ✅ corrupted saved data does not crash the app
- ✅ offline: notice shown and built-in search still works
- ✅ installed app shell opens with no network (service worker)

### Accessibility (15/15)

- ✅ dark · home: axe scan has no serious or critical issues · _no issues_
- ✅ dark · nutrition: axe scan has no serious or critical issues · _no issues_
- ✅ dark · add: axe scan has no serious or critical issues · _no issues_
- ✅ dark · activity: axe scan has no serious or critical issues · _no issues_
- ✅ dark · profile: axe scan has no serious or critical issues · _no issues_
- ✅ dark · analytics: axe scan has no serious or critical issues
- ✅ light · home: axe scan has no serious or critical issues · _no issues_
- ✅ light · nutrition: axe scan has no serious or critical issues · _no issues_
- ✅ light · add: axe scan has no serious or critical issues · _no issues_
- ✅ light · activity: axe scan has no serious or critical issues · _no issues_
- ✅ light · profile: axe scan has no serious or critical issues · _no issues_
- ✅ light · analytics: axe scan has no serious or critical issues
- ✅ keyboard: Tab reaches the tab bar and Enter activates it
- ✅ keyboard: focus stays inside an open sheet and Escape closes it
- ✅ keyboard: arrow keys move a segmented control

### Responsive (8/8)

- ✅ dark · no horizontal scroll at 320 px on every tab
- ✅ dark · no horizontal scroll at 390 px on every tab
- ✅ dark · no horizontal scroll at 768 px on every tab
- ✅ dark · no horizontal scroll at 1280 px on every tab
- ✅ light · no horizontal scroll at 320 px on every tab
- ✅ light · no horizontal scroll at 390 px on every tab
- ✅ light · no horizontal scroll at 768 px on every tab
- ✅ light · no horizontal scroll at 1280 px on every tab

### PWA (2/2)

- ✅ every built JS/CSS chunk is precached, so lazy screens open offline
- ✅ manifest: standalone, dark theme, PNG and maskable icons that load

### Stability (1/1)

- ✅ no uncaught errors or console errors during the run

## Unit tests (60)

**Carried over from 1.1.0 (42):** food scaling and serving changes; totals; label conversion; recipes; macro split; input validation; database consistency; search ranking; Mifflin-St Jeor; MET estimates; source merging and double-count prevention; targets; de-duplication; demo labelling and idempotent re-sync; store create, edit, duplicate and delete; persistence; export/import; Open Food Facts mapping; and the under-18 safeguards. Two of the safety tests now use the youth EER as the reference for maintenance.

**New in 1.2.0 (18):**

- **Energy and targets:**
  - macro energy equals the target across body sizes
  - a custom target is kept exactly
  - youth EER and Schofield against hand calculations
  - the under-18 rest-day floor
  - unrecorded activity and missing food give null, not 0
  - pro-rating of estimated resting energy
- **Training:** swim pace, session-RPE load, ACSM carbohydrate ranges, and the competition plan scaled to weight and start time.
- **Store:**
  - planned sessions set the day type without counting as burned energy
  - completing a plan links the workout
  - competition dates become competition days, and the checklist persists
- **Data handling:**
  - the double-tap guard
  - moving an entry to another day
  - a malformed import is rejected and existing data kept
  - 1.2 data round-trips through export and import
  - a 1.1 stored state migrates without data loss.

## Calculation spot checks (tests against hand calculations)

| Case | Hand calculation | App |
|---|---|---|
| Macro energy vs target, many body sizes | protein·4 + carbs·4 + fat·9 = target | equal in every case |
| Boy 15 y, 60 kg, 170 cm, active (PA 1.26): IOM EER | 88.5 − 61.9·15 + 1.26·(26.7·60 + 903·1.70) + 25 = 3,137.7 kcal | 3,137.7 |
| Same boy, Schofield resting energy | 17.686·60 + 658.2 = 1,719.4 kcal | 1,719.4 |
| Estimated resting 1,800 kcal/day, half the day gone, 800 kcal eaten | resting so far 900; balance −100; full-day estimate 1,800 | 900 / −100 / 1,800 |
| No activity recorded, resting 1,840 | activity unknown (not 0); total 1,840; no balance without food | null / 1,840 / null |
| Swim 2 km in 40 min | 2:00 per 100 m | 120 s |
| 60 min easy with RPE 8; 60 min hard with no RPE (default 7) | 480; 420 | 480; 420 |
| Competition plan, 60 kg, start 10:00 | meal at 07:00 with 60–180 g carbs (1–3 g/kg); fluids at 06:00, 300–420 ml (5–7 ml/kg) | matches |
| Competition plan in the browser, 72 kg, start 09:00 | meal at 06:00 with 72–216 g | matches |

## Deployment

The GitHub Actions workflow runs `npm ci`, `npm test` and `npm run build`, copies `index.html` to `404.html`, and deploys to GitHub Pages. For the 1.2.0 push (commit `f89468d`), GitHub Actions run 48151099949 passed: *test-and-build* (npm ci, 60 unit tests, build) and *deploy* both succeeded at 20:13 UTC on 8 December 2026, and GitHub reports deployment 8390103140 as *success*. Details are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

**Not verified from here:** this development environment's network proxy blocks `github.io`, so I could not load the live site myself. It must be checked in a real browser on a phone and a computer. GitHub's own deployment status reports the page URL as https://2xternal.github.io/Kinetic/.

## Not tested

These are **not** counted as passes:

- **The live GitHub Pages site,** and installing it from there on a real iPhone, Android phone or desktop. The proxy blocks `github.io` here. The same build was tested locally, including the installable manifest, icons, splash links and offline mode.
- **Safari and iOS, Firefox, and physical phones.** Only Chromium was used, at several viewport sizes. iOS splash screens and the safe-area layout need a real iPhone to confirm.
- **The "new version ready" prompt across a real deploy.** The code path was written and type-checked but not exercised end to end, because that needs two deployed versions.
- **Live Apple Health (HealthKit).** Not possible from a website; it needs a native iOS app.
- **Live Garmin Connect.** Needs Garmin developer approval and a backend, and neither exists.
- **Open Food Facts success path.** The network was blocked, so only the failure and offline paths were tested in the browser. Response parsing is unit tested with sample data.
- **Camera barcode scanning.** The test browser has no camera; manual barcode entry was tested.
- **Notification delivery.** Preferences are saved, but the web version delivers no reminders.
- **Screen readers.** VoiceOver and TalkBack were not tested. axe-core scans and keyboard checks were run.
- **Usability testing with real people**, including athletes under 18.
- **Load performance on a real phone network.** Bundle sizes are measured above, but no timing on a device was recorded for this release.

## Working, simulated, or incomplete

| Feature | Status |
|---|---|
| Food logging, custom foods, recipes, saved meals, favourites, moving entries, double-tap guard | **Working**, tested |
| Built-in USDA-based food database (offline) | **Working**, tested |
| Open Food Facts search and barcode lookup | **Implemented**; the failure path is tested, the live success path is untested here |
| Camera barcode scanning | **Implemented** where the browser supports `BarcodeDetector`; untested |
| Energy, macro and target calculations, youth equations, so-far vs full-day energy | **Working**, unit and browser tested |
| Activity, RPE, swimming detail, planned sessions, day types, load trends | **Working**, tested |
| Performance hub, competitions, checklist, competition-day plan | **Working**, tested |
| Analytics, calendar, history, hide-calories mode, customizable dashboard, profile photo | **Working**, tested |
| Persistence, migration from 1.1, export, import, delete | **Working**, tested |
| PWA: offline mode, precache, manifest, icons, splash screens | **Working in Chromium**, tested locally; iPhone install untested |
| Live site on GitHub Pages | **Deployed** by GitHub Actions; not loaded from this environment (see above) |
| Apple Health connection | **Not available** in the web app; the app says so and offers demo mode |
| Garmin Connect connection | **Not available** without credentials and a backend; the app says so |
| Wearable data shown in the app | **Simulated** in demo mode, and labelled "Simulated" everywhere |
| Notifications | **Preferences only**; no delivery in the web version |
