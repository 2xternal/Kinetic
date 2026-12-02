# Kinetic 1.1.0 · Testing report

Date: 2 December 2026. Every result below comes from a test that was actually run. Anything that could not be tested in this environment is listed under [Not tested](#not-tested) and is not counted as a pass.

## Summary

| Suite | Result |
|---|---|
| Unit tests (Vitest, jsdom) | **42 of 42 pass** |
| End-to-end suite (Playwright + Chromium, production build) | **81 of 81 pass** on the final run. The first run of the 80-check suite: **65 pass, 15 fail** |
| Accessibility (axe-core 4.10, WCAG 2 A/AA rules) | 12 screen scans (6 screens × light and dark): **0 serious or critical issues and 0 minor issues** on the final run. First run: 9 of 12 scans failed |
| TypeScript strict type check | Pass, 0 errors |
| ESLint | 0 errors, 3 warnings (React Fast Refresh and hook-dependency hints; no runtime effect) |

Commands: `npm test` (unit tests), `npm run e2e` (builds the app, serves it, runs the suite, and writes `e2e/results.json` plus screenshots to `e2e/screenshots/`).

Environment: Linux, Node 22, Chromium (Playwright 1.63), viewports 320, 390, 768 and 1280 px, light and dark colour schemes. Outbound internet was blocked, so Open Food Facts calls fail here. That is how the failure paths were tested.

## How the work was done

1. Backed up the 1.0.0 code (`kinetic-v1.0.0-pre-qa-backup.tgz`) and committed it as the baseline in a local git repository.
2. Read every source file and listed issues before changing anything (see the code-inspection list below).
3. Fixed issues in small commits, re-running the unit tests after each one.
4. Wrote the end-to-end suite, ran it, fixed what it found, and re-ran until it was clean.
5. Reviewed screenshots of every main screen in both themes and at 320 px, and fixed the layout problems found.

## Issues found and resolved

### Found by reading the code (before testing)

| # | Issue | Severity | Fix |
|---|---|---|---|
| 1 | Demo mode replaced the user's real weigh-ins, and demo weigh-ins were not removed with demo data, so simulated values could pass as real ones | High (data integrity, simulated data not labeled) | Demo weigh-ins are flagged, merged without overwriting, and removed with demo data. Unit tested |
| 2 | Users under 18 could enter a custom energy target below maintenance (a deficit) | High (safety) | Custom target floored at estimated maintenance. Unit and E2E tested |
| 3 | Changing age to under 18 kept an existing weight-loss goal | High (safety) | The store replaces it with "Fuel performance". Unit tested |
| 4 | "Delete all data" overwrote the stored data instead of deleting it | Medium (privacy) | Storage key removed. Unit and E2E tested |
| 5 | Insights and analytics averages included today's unfinished day | Medium (accuracy) | Completed days only, labeled. Unit tested |
| 6 | Under-fueling insight warned adults with a deliberate fat-loss goal about their planned deficit | Low | Compared to the planned target instead |
| 7 | "Share anonymous usage stats" toggle had no effect | Low (non-functional element) | Removed |
| 8 | Body weight was not validated at the data layer | Low | Range-checked (20–320 kg). Unit tested |
| 9 | Sleep and HRV insight wording went beyond the evidence (for example "extra carbohydrate" for a low HRV reading) | Low | Reworded, with sources cited in code |

### Found by the end-to-end suite

| # | Failing check (first run) | Cause | Kind | Fix |
|---|---|---|---|---|
| 10 | Onboarding · invalid age disables Continue | A field showing an error kept the previous valid value, so invalid input was silently ignored. This also affected every form, for example a 0-minute session would save as 60 | **Product bug** | Invalid input clears the value; forms block submission |
| 11–19 | Accessibility · 9 of 12 axe scans | Unlabeled progress bars (Home, Nutrition); contrast below 4.5:1 on 8 colour pairs | **Product bug** | `aria-label` on every meter; colour tokens adjusted (each pair now 4.6:1 or better) |
| 20 | Privacy · import restores an export after delete all | After deleting everything and onboarding again, the app reopened the old Data & privacy screen instead of Home | **Product bug** | Navigation resets on delete |
| 21 | Responsive · no horizontal scroll at 320 px (later run) | Charts drew one frame at a guessed width before measuring | **Product bug** | Measure before paint |
| 22 | Stability · no console errors (later run) | First-frame negative SVG widths from the fix above | **Product bug** | Charts skip drawing until measured |
| 23 | Dashboard · manual steps | Test selector matched two fields | Test script | Selector scoped to the sheet |
| 24 | Analytics · custom range | Test selector matched "To" and "Total" | Test script | Exact label |
| 25 | Activity · estimated session calories | Test read the value before React re-rendered | Test script | Wait for the value |
| 26 | Activity · duplicate session blocked | Depended on the failed step above | Test script | Passed once #25 was fixed |

### Found by visual review

| # | Issue | Fix |
|---|---|---|
| 27 | Demo banner's "Manage" button ran past the card edge | Text wraps; button keeps its size |
| 28 | Energy numbers clipped and a source badge overlapped a number at 320 px | Ring stacks above the breakdown under 380 px |
| 29 | Demo meals showed portions like "1.37 × 1 medium" | Quarter servings |
| 30 | "1 entries" | Plural fixed |

## End-to-end results (final run)

| Area | Checks | Pass | Fail |
|---|---|---|---|
| Onboarding | 6 | 6 | 0 |
| Navigation | 2 | 2 | 0 |
| Food | 13 | 13 | 0 |
| Dashboard | 6 | 6 | 0 |
| Activity | 6 | 6 | 0 |
| Integrations | 6 | 6 | 0 |
| Analytics | 4 | 4 | 0 |
| Settings | 6 | 6 | 0 |
| Privacy | 4 | 4 | 0 |
| Persistence | 1 | 1 | 0 |
| Robustness | 3 | 3 | 0 |
| Accessibility | 15 | 15 | 0 |
| Responsive | 8 | 8 | 0 |
| Stability | 1 | 1 | 0 |

**Onboarding**

- ✅ welcome screen renders with Get started
- ✅ invalid age disables Continue and explains why
- ✅ under-18 sees growth note and no weight-loss goal
- ✅ back button and skip work
- ✅ minor profile stored without a deficit goal
- ✅ full onboarding (adult) with all fields

**Navigation**

- ✅ all five tabs open and mark the current tab
- ✅ every Profile row opens its screen and Back returns (9 rows)

**Food**

- ✅ search → detail → add, with exact calories for 1 cup and 2 cups of rice (logged in 1044 ms of scripted interaction)
- ✅ switching serving to grams keeps the same amount and recalculates
- ✅ one-tap quick add from results
- ✅ custom food: rejects mismatched label, then creates and logs
- ✅ empty name is rejected
- ✅ quick add one-off entry without saving
- ✅ recipe builder creates a per-portion food (portion 129 g = 185.2 kcal)
- ✅ barcode: invalid number rejected, unreachable database falls back to manual creation
- ✅ favorites, recent and frequent lists
- ✅ Nutrition log: edit quantity, delete with undo, duplicate
- ✅ move an entry to another meal
- ✅ save a meal, log it again, delete the saved meal
- ✅ micronutrient breakdown toggles

**Dashboard**

- ✅ calories on Home equal the sum of logged entries (2482 kcal)
- ✅ water add and undo
- ✅ manual steps from Home show a Manual source
- ✅ resting energy without device data is labeled Estimated
- ✅ date strip, calendar and Today button change the day
- ✅ quick log chip re-logs a recent food

**Activity**

- ✅ log a session with an estimated calorie value (634 kcal for 60 min moderate run at 72 kg)
- ✅ an overlapping duplicate session is blocked
- ✅ invalid duration is rejected
- ✅ second session on the same day, then edit and delete with undo
- ✅ day type override changes the energy target (training 2787 vs rest 2331 kcal)
- ✅ fueling cards and pre/post-workout logging links

**Integrations**

- ✅ real Apple Health connect explains why it is unavailable (no fake success)
- ✅ demo Garmin data is labeled Simulated and re-sync adds nothing new (Demo sync: 0 new, 7 updated, 0 duplicates skipped)
- ✅ second simulated device does not duplicate sessions (70 sessions before and after)
- ✅ source priority can be reordered
- ✅ simulated data is labeled on Home and Activity
- ✅ disconnect with data removal deletes only that device’s records

**Analytics**

- ✅ every range renders charts
- ✅ custom range rejects a start after the end
- ✅ body weight: add, reject impossible value, delete
- ✅ calendar day opens that day in Nutrition

**Settings**

- ✅ appearance: light, dark and system apply
- ✅ imperial units change displays, not stored values
- ✅ custom targets apply and reset
- ✅ under-18: custom deficit target is raised to maintenance (1,600 requested → 2,595 kcal applied)
- ✅ notification preferences toggle and persist
- ✅ privacy toggles control what is stored

**Privacy**

- ✅ export downloads a JSON file with all records (kinetic-export-2026-12-02.json, 10 entries)
- ✅ import rejects a foreign file
- ✅ remove demo data keeps the user’s own entries
- ✅ import restores an export after delete all

**Persistence**

- ✅ data survives closing and reopening the app (10 entries, 2 sessions restored)

**Robustness**

- ✅ corrupted saved data does not crash the app
- ✅ offline: notice shown and built-in search still works
- ✅ installed app shell opens with no network (service worker)

**Accessibility**

- ✅ dark · home: axe scan has no serious or critical issues
- ✅ dark · nutrition: axe scan has no serious or critical issues
- ✅ dark · add: axe scan has no serious or critical issues
- ✅ dark · activity: axe scan has no serious or critical issues
- ✅ dark · profile: axe scan has no serious or critical issues
- ✅ dark · analytics: axe scan has no serious or critical issues
- ✅ light · home: axe scan has no serious or critical issues
- ✅ light · nutrition: axe scan has no serious or critical issues
- ✅ light · add: axe scan has no serious or critical issues
- ✅ light · activity: axe scan has no serious or critical issues
- ✅ light · profile: axe scan has no serious or critical issues
- ✅ light · analytics: axe scan has no serious or critical issues
- ✅ keyboard: Tab reaches the tab bar and Enter activates it
- ✅ keyboard: focus stays inside an open sheet and Escape closes it
- ✅ keyboard: arrow keys move a segmented control

**Responsive**

- ✅ dark · no horizontal scroll at 320 px on every tab
- ✅ dark · no horizontal scroll at 390 px on every tab
- ✅ dark · no horizontal scroll at 768 px on every tab
- ✅ dark · no horizontal scroll at 1280 px on every tab
- ✅ light · no horizontal scroll at 320 px on every tab
- ✅ light · no horizontal scroll at 390 px on every tab
- ✅ light · no horizontal scroll at 768 px on every tab
- ✅ light · no horizontal scroll at 1280 px on every tab

**Stability**

- ✅ no uncaught errors or console errors during the run

## Unit tests (42)

- **Nutrition (10):** per-100 g scaling; recalculation when serving or quantity changes; unknown micronutrients stay unknown; daily totals; label to per-100 g conversion; recipe portion maths; macro energy split; invalid label rejection; every built-in food's energy within 25% of its macros (Atwater, fibre at 2 kcal/g); search ranking.
- **Energy and targets (10):** Mifflin-St Jeor for male and female and missing data; MET workout energy; per-metric source priority (never summed); a device's workouts are not double counted inside its active energy; BMR fallback; training vs rest targets; no deficit under 18; adult deficit floor; overrides; defaults without body data.
- **De-duplication (5):** overlapping-session detection; re-sync updates in place; cross-source duplicate keeps the priority source; daily summaries replaced per source; demo records always labeled and idempotent across re-syncs and devices.
- **Store (8):** create, edit, duplicate and delete entries; persistence and rehydration; manual duplicate blocked; demo removal keeps real data; export/import round trip and foreign-file rejection; an unavailable integration fails clearly; Open Food Facts mapping (kJ, salt to sodium, brand, serving); barcode validation.
- **Safety and hygiene (9):** under-18 custom target floor, with and without body data; adult overrides respected; goal reset at under 18; demo weigh-ins; every demo record marked; impossible weight rejected; delete-all removes storage; insights ignore the in-progress day.

## Calculation spot checks (verified by tests against hand calculations)

| Case | Expected | App |
|---|---|---|
| White rice, 1 cup (158 g at 130 kcal/100 g) | 205.4 kcal | 205 |
| White rice, 2 cups | 410.8 kcal | 411 |
| Banana, 118 g → switch to grams, 200 g | 105 kcal → 178 kcal | 105 → 178 |
| Recipe: 158 g rice + 100 g chicken, 2 portions | 129 g, 185.2 kcal per portion | 129 g, 185.2 kcal |
| Moderate run, 60 min, 72 kg: (9.8 − 1) × 72 × 1 h | 634 kcal | 634 |
| BMR, male, 75 kg, 180 cm, 25 y: 10·75 + 6.25·180 − 5·25 + 5 | 1,755 kcal | 1,755 |
| Device active 900 + its 600 kcal workout + manual 300 kcal session | 1,200 active | 1,200 |
| Home calories vs sum of all logged entries | equal | equal (2,482 kcal in the run) |
| Under-18, 1,600 kcal custom target | ≥ maintenance | 2,595 kcal applied |

## Performance

Measured in Chromium with 4× CPU slowdown, median of 3 runs, 60 days of demo data:

| Action | 1.0.0 | 1.1.0 |
|---|---|---|
| Open Analytics | 584 ms | 646 ms |
| Switch Analytics to Year | 574 ms | 570 ms |
| Open Home tab | 155 ms | 150 ms |

These are within run-to-run noise, so **this release does not claim a measurable speed-up**. A CPU profile of opening Analytics and switching to Year showed Kinetic's own JavaScript at about 60 ms in total (unthrottled). The rest is browser layout and paint, and test-driver overhead. The per-date index and cached formatters reduce work as history grows, but at 60 days the gain isn't visible. The production bundle is 103 kB gzipped JavaScript plus 4.6 kB CSS. A meal is logged in about 1 second of scripted interaction (search, open, adjust, add), well inside the 30-second target. Real-user timing still needs usability testing.

## Not tested

These are **not** counted as passes:

- **Live Apple Health (HealthKit) sync.** Not possible in a web build; needs the native iOS app.
- **Live Garmin Connect sync.** Needs Garmin developer approval and a backend; none exists.
- **Open Food Facts success path.** The network was blocked here, so only the failure and offline fallback paths were tested in the browser. Response parsing is unit tested with sample payloads.
- **Camera barcode scanning.** No camera in the test browser; manual barcode entry was tested.
- **Notification delivery.** Preferences are saved (tested); no reminders are delivered in the web version.
- **Real devices.** Safari/iOS, Firefox and physical phones were not tested; only Chromium at several viewport sizes.
- **Screen readers.** VoiceOver and TalkBack were not tested; axe-core and keyboard checks were.
- **Usability testing with real people**, including the 30-second meal-logging goal.

## Working, simulated, or incomplete

| Feature | Status |
|---|---|
| Food logging, custom foods, recipes, saved meals, favorites, recent/frequent | **Working**, tested |
| Built-in USDA-based food database (offline) | **Working**, tested |
| Open Food Facts search and barcode lookup | **Implemented**; failure path tested; live success path untested here |
| Camera barcode scanning | **Implemented** where the browser supports `BarcodeDetector`; untested |
| Calorie, macro, energy-expenditure and target calculations | **Working**, unit and E2E tested |
| Activity logging, athlete mode, day types, fueling, comparisons | **Working**, tested |
| Analytics, calendar, history, body weight | **Working**, tested |
| Persistence across restarts, export, import, delete | **Working**, tested |
| Offline use (data and app shell) | **Working**, tested in Chromium |
| Apple Health connection | **Not available** in the web build; the app says so and offers demo mode |
| Garmin Connect connection | **Not available** without credentials and a backend; the app says so |
| Wearable data shown in the app | **Simulated** (demo mode), labeled "Simulated" everywhere |
| Notifications | **Preferences only**; no delivery in the web version |
