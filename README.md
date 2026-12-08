# Kinetic

**Fuel your performance. Train smarter. Recover better.**

Kinetic tracks nutrition, training, energy expenditure and recovery in one app for competitive athletes. Every number shows where it came from: recorded by a device, entered by you, estimated by Kinetic, or simulated in demo mode.

Version **1.2.0** is a responsive, installable web app (PWA) built with React and TypeScript. It is designed mobile-first, to look and behave like a native iOS app, and it also works on tablet and desktop. The calculations and data layer are free of browser code, so they can move into an Expo / React Native app unchanged (see *Native path*).

- **Live app:** https://2xternal.github.io/Kinetic/ (deployed by GitHub Actions on every push to `main`)
- **Repository:** https://github.com/2xternal/kinetic

| Dark | Light |
|---|---|
| <img src="docs/screenshots/dark-home.png" width="260" alt="Home dashboard, dark theme"> | <img src="docs/screenshots/light-home.png" width="260" alt="Home dashboard, light theme"> |

More screenshots are in [`docs/screenshots/`](docs/screenshots). They use the fictional demo athlete "Alex" and simulated data.

---

## Contents

1. [Features](#features)
2. [Install and run](#install-and-run)
3. [Deploy and redeploy](#deploy-and-redeploy)
4. [Install as an app (PWA)](#install-as-an-app-pwa)
5. [Architecture](#architecture)
6. [Data model](#data-model)
7. [Calculation methods](#calculation-methods)
8. [Young athletes (under 18)](#young-athletes-under-18)
9. [Food databases](#food-databases)
10. [Apple Health and Garmin](#apple-health-and-garmin)
11. [Demo mode](#demo-mode)
12. [Testing](#testing)
13. [Privacy and security](#privacy-and-security)
14. [Limitations](#limitations)
15. [Technical decisions](#technical-decisions)
16. [Version history](#version-history)

---

## Features

**Home dashboard**
- **Today's fuel ring:** intake against today's target. The card separates *burned so far* (resting energy accumulated up to now, plus recorded activity) from the *full-day estimate*.
- **Missing data is never shown as zero.** Activity reads "Not recorded" when nothing has been recorded, and the balance waits until food is logged.
- **Macro rings:** protein, carbohydrate and fat, each showing grams still to go.
- **Daily cards:**
  - water with quick-add and undo, and steps
  - training summary (sessions, minutes, load)
  - upcoming planned sessions and the next competition
  - recovery and sleep (only when data exists)
  - evidence-based insights, a 7-day chart and recent meals and sessions
- **Customizable:** reorder or hide any card in *Profile → Customize dashboard*.
- **Compact week strip and month calendar** for any past day.

**Nutrition**
- **Meals:** Breakfast, Lunch, Dinner and Snacks, plus Pre-workout and Post-workout in athlete mode. Each meal has an icon, a per-meal macro breakdown and bar, and collapses.
- **Entries:** tap one to change the serving, quantity, meal or **date** (move it to another day), duplicate it, or delete it with undo.
- **Per-meal menu:** copy from the previous day, copy to today, or save as a reusable meal.
- **Hydration card:** +150, 250, 500 and 750 ml.
- **Micronutrients** against FDA daily values, with how many foods actually reported each nutrient.
- **Neutral language:** "Still to fuel" and "Reached", never "over" or "remaining allowance".

**Add food** (centre tab)
- **Search:** the built-in USDA-based database and your own foods, plus Open Food Facts when online.
- **Lists:** Recent, Frequent, Favorites, Saved meals and My foods.
- **Servings:** household units plus g, oz and (for liquids) ml. Values update live.
- **Source on every result:** USDA, Open Food Facts, your food, recipe, or your estimate.
- **Barcode:** camera where the browser supports `BarcodeDetector`, otherwise type the number.
- **Create your own:** quick add, a custom food from a nutrition label (checked against Atwater energy), and a recipe builder.
- **Double-tap guard:** the same food tapped twice within 2.5 s is logged once. A repeat within 2 minutes is logged with an Undo prompt.

**Activity and athlete mode**
- **Sessions:** swim, run, ride, row, strength, team sport, HIIT and other. Log several per day, as training or race, with time, duration, intensity, **RPE**, distance, heart rate and notes.
- **Swimming:** distance in m or yd, pool length (25 m, 50 m, 25 yd, open water), stroke, and live pace per 100 m. Implausible paces are rejected.
- **Planned sessions:** schedule future sessions and mark them done; the logged session links back to the plan. Planned training counts towards today's carbohydrate and water targets before you train.
- **Day type:** Auto, Training, Rest or Race. Auto detects competition, then logged or planned training, otherwise rest, and explains which rule applied.
- **Volume and load:** 7-day and 4-week volume, frequency and swim distance. Session-RPE load is compared with the 4-week average once 3 weeks of data exist.
- **Also on this screen:** recovery trends, and a training-day vs rest-day nutrition comparison.

**Performance hub**
- **Competitions:** countdown, editable preparation checklist, and schedule.
- **Competition-day fuelling plan:** scaled to body weight and start time, from the day before through to recovery. It is labelled as general guidance, not medical advice.
- **Weekly summary** from recorded data only, sport-specific fuelling notes, and past competitions.
- **Competition-day mode on Home** when an event is today.

**Analytics**
- **Views:** Day, Week, Month, Year and custom ranges up to two years.
- **Charts:** energy in vs out, macros in grams, training frequency per week and minutes by sport, swim distance, hydration (averaged over logged days only), recovery and sleep, and optional body weight.
- **History calendar:** coloured by balance, or by logged and training days when calories are hidden or the user is under 18.

**Profile and settings**
- **Profile:** photo (resized on the device to 192 px, with location metadata stripped), personal details, and sport and training.
- **Nutrition and performance:** shows the method used for targets, plus custom targets and a **hide calories and weight** option.
- **App settings:** dashboard layout, appearance (light, dark, system), units, and notifications.
- **Integrations:** health integrations and data-source priority.
- **Data and privacy:** export, import and delete-all, with the date of the last export.
- **Information:** privacy policy, help, changelog, account and version.

## Install and run

Requires Node 20.19 or newer (Node 22 is used in CI).

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # 60 unit tests (Vitest)
npm run typecheck    # strict TypeScript
npm run lint         # ESLint
npm run build        # type-check + production build into dist/
npm run preview      # serve the production build
npm run e2e          # production build + 99 browser checks (needs Playwright with Chromium)
npm run screenshots  # regenerate docs/screenshots (needs Playwright)
npm run icons        # regenerate icons and iOS splash screens from the logo (needs Playwright)
```

`.npmrc` sets `legacy-peer-deps=true`. Vitest 4 lists many optional peer packages, and npm 10 fails to resolve them without this setting.

**Environment variables.** There are no API keys in this project and none are needed. The one optional setting is in `.env.example`:

| Variable | Purpose |
|---|---|
| `VITE_GARMIN_BACKEND_URL` | Base URL of a Garmin token-exchange backend. Without it the Garmin adapter reports itself unavailable. |

Copy it to `.env.local`, which git ignores. Never put a secret in a `VITE_` variable: anything with that prefix is compiled into the public JavaScript.

## Deploy and redeploy

The site is hosted on **GitHub Pages** and built by **GitHub Actions** (`.github/workflows/deploy.yml`):

1. **Trigger:** a push to `main`, or the *Run workflow* button.
2. **Build job:** `npm ci`, then `npm test`. If any test fails, nothing is deployed.
3. **Build output:** `npm run build`, which also writes the service worker with a fresh cache id.
4. **Fallback page:** `dist/index.html` is copied to `dist/404.html`, so refreshing any address loads the app rather than GitHub's 404 page.
5. **Deploy job:** uploads `dist/` and publishes it to Pages.

**To redeploy**, commit and push to `main`:

```bash
git add -A
git commit -m "Describe the change"
git push origin main
```

Then watch the run under the repository's **Actions** tab. It takes about a minute.

**One-time setup** (already done for this repository): *Settings → Pages → Build and deployment → Source: GitHub Actions*.

**Paths.** The app uses relative paths (`base: './'` in Vite) and hash-based navigation (`#home`, `#nutrition`, …). It therefore works under `/Kinetic/` or any other sub-path with no configuration, and a refresh never needs server-side routing. GitHub Pages serves it over HTTPS.

**Updates for installed users.** Page loads check the network first, so a new deploy is picked up on the next visit. When a new version takes over an open app, a "A new version of Kinetic is ready" prompt with **Reload** appears, instead of swapping code mid-task.

## Install as an app (PWA)

- **iPhone or iPad (Safari):** open the live URL, tap Share, then *Add to Home Screen*.
- **Android (Chrome):** menu, then *Install app*.
- **Desktop (Chrome or Edge):** use the install icon in the address bar.

The installed app runs full screen (`display: standalone`). It has PNG and maskable icons, an Apple touch icon, and dark splash screens for nine iPhone and iPad sizes. Safe-area insets are respected around the notch and home indicator.

After the first visit it works offline: every JavaScript and CSS file of the build is cached at install. Data always stays on the device.

## Architecture

```
src/
  types.ts                 Domain types (Food, FoodEntry, Workout, PlannedSession, Competition, …)
  version.ts, changelog.ts App version and in-app changelog
  lib/                     Pure logic, no React
    energy.ts              Resting energy (Mifflin-St Jeor, Schofield), youth EER, METs, session load,
                           swim pace, day energy, targets, carbohydrate guidance
    guidance.ts            Sport fuelling notes and the competition-day plan
    nutrition.ts           Scaling, totals, recipes, macro split, label validation
    dedupe.ts              Workout and daily-summary de-duplication
    insights.ts            Fuelling and recovery observations
  data/foods.ts            Offline USDA-derived food database + ranked search
  services/                Open Food Facts; HealthProvider adapters (Apple Health, Garmin, demo)
  store/
    useStore.ts            Zustand store: data, actions, validation, persistence (schema v2), sync
    selectors.ts           summarizeDay(): the one place a day's totals, energy and targets are derived
  components/              Design system (Sheet, Ring, charts, DateStrip, MonthCalendar, Brand mark …)
  screens/                 Home, Nutrition, AddFood, Activity, Performance, Analytics, Integrations,
                           Profile, Settings, Info (policy, help, changelog, dashboard, account), Onboarding
public/                    Manifest, service worker, icon, icons/, splash/
scripts/                   Icon and screenshot generators
tests/                     Unit tests          e2e/  Browser test suite
```

**Principles**
- All calculations are pure, unit-tested functions.
- Screens read raw data and call `summarizeDay`, so derived numbers can never go stale.
- Every logged entry stores a snapshot of its food, so editing a custom food never rewrites history.
- Rarely used screens (Analytics, Performance, Integrations, Info) are loaded on demand. This keeps the first load around 110 kB of gzipped JavaScript.

## Data model

Data is saved in the browser under the `kinetic-store` key, at schema version 2. Data saved by 1.0 and 1.1 (version 1) is migrated automatically and is not lost.

| Collection | Contents (abridged) |
|---|---|
| `profile` | age, height, weight, sex, sport, activity level, training days, goal, diet, units, athlete mode, custom targets, photo |
| `settings` | theme, notifications, privacy, demo mode, source priority, dashboard layout, hide calories, last export |
| `entries` | date, meal, food snapshot, serving, quantity, created time |
| `customFoods`, `savedMeals`, `favorites` | your foods, recipes and meals |
| `workouts` | date, start, duration, type, kind (training or race), intensity, RPE, kcal, distance, pool, stroke, heart rate, notes, source, link to plan |
| `planned` | date, time, type, duration, intensity, notes, linked workout once done |
| `competitions` | name, date, start time, location, events, notes, checklist |
| `daily` | per date and source: resting and active energy, steps, resting HR, HRV, sleep, recovery |
| `water`, `weights`, `dayTypes`, `connections` | |

Values are stored metric and converted only for display. Imports are validated: a file with malformed dates or records is rejected as a whole, and existing data is left untouched.

## Calculation methods

**Food and recipes**
- **Food scaling:** nutrients are stored per 100 g, so an entry is `per100 × grams / 100`. Unknown nutrients stay unknown rather than becoming zero.
- **Label entry:** per-serving values are converted to per 100 g and checked against Atwater factors (4/4/9 kcal/g).
- **Recipes:** ingredient totals divided by total weight.

**Resting energy**
- **Adults:** Mifflin-St Jeor (1990): `10W + 6.25H − 5A + 5` for men, `−161` for women, and the midpoint when sex isn't given.
- **Under 18s:** Schofield (1985) equations for ages 10–18: `17.686W + 658.2` for boys, `13.384W + 692.6` for girls.
- **Device or manual values** replace the estimate when present.

**Energy so far and full day**
- **Resting so far:** an estimate is pro-rated by how much of the day has passed. Device values are used as reported.
- **Full-day estimate:** full-day resting energy plus activity recorded so far.
- **Activity:** shows "Not recorded", not 0, when nothing has been recorded.
- **Balance:** intake minus energy burned so far. It is shown only once food has been logged, so the morning never shows a misleading deficit.

**Workout energy and load**
- **Workout energy:** `(MET − 1) × kg × hours`, with METs from the Compendium of Physical Activities. You can edit it.
- **No double counting:** a device's daily active energy already includes that device's workouts, so only sessions from other sources are added on top.
- **Session load:** RPE × minutes (Foster 2001). When no RPE is entered, a default from intensity is used (easy 3, moderate 5, hard 7, max 9).
- **Swim pace:** seconds per 100 m from duration and distance.

**Targets**
- **Adult calories:** resting energy × activity factor × goal factor.
- **Athlete mode:** +10 % on training and competition days and −8 % on rest days. The floor is 1.2 × resting energy for adults, and maintenance for under 18s.
- **Protein:** 1.6–2.0 g/kg by goal.
- **Fat:** 27 % of energy, rounded to the gram first.
- **Carbohydrate:** fills the remainder, so the three macros add up exactly to the calorie target.
- **Water:** 35 ml/kg plus 500 ml per hour of training, planned or done.
- **Custom targets** win.
- **Carbohydrate guidance** follows ACSM/AND/DC 2016 by training load: 3–5, 5–7, 6–10 or 8–12 g/kg per day.
- **Competition-day plan:**
  - fluids 5–7 ml/kg about 4 h before (ACSM 2007)
  - a meal of 1–3 g/kg carbohydrate 3 h before
  - a small snack about 1 h before
  - recovery carbohydrate and protein afterwards (ACSM 2016, IOC 2018)

**Why 1.1 showed 2,852 kcal with macros adding to about 2,858.** Each macro was rounded separately, so the rounded grams did not add up to the rounded target. Since 1.2.0, protein and fat are rounded first and carbohydrate is computed from what is left, so the totals match exactly. A unit test checks this across many body sizes.

## Young athletes (under 18)

- **Needs are estimated for a growing body.** Resting energy uses the Schofield youth equations. Daily needs use the IOM (2005) Estimated Energy Requirement for ages 9–18, which includes an allowance for growth, rather than adult equations.
- **No deficits.** The weight-loss goal is hidden, and targets never fall below estimated needs. A custom target below needs is raised, with an explanation.
- **Language.**
  - "Fueled X % of needs" replaces energy balance.
  - Insights suggest a sports dietitian rather than restriction.
  - There is no "earn food by exercising" framing.
- **Hide calories and weight** can be turned on by anyone. It removes calorie numbers from the dashboard, food log, search results, sessions and charts, and hides the weight chart, while keeping macros, hydration and training. Calories still appear in forms where you type them in, such as a nutrition label.
- **Estimates are labelled as estimates,** and guidance is labelled as not medical advice.

## Food databases

- **Built-in (offline):** about 90 common and sports foods, with per-100 g values and household servings from USDA FoodData Central. A test checks each item's energy against its macros.
- **Open Food Facts:**
  - text search and barcode lookup, with no key needed
  - kJ is converted to kcal, and salt to sodium
  - requests time out after 7 s and fall back to the offline database with a visible notice
  - results carry their source label; data is ODbL-licensed.
- **USDA live search (future):** FoodData Central's API needs a key, which must sit behind a backend, never in this client.

## Apple Health and Garmin

**What works today:** these integrations do **not** sync real data in the web app, and the app says so.

- **Apple Health (HealthKit)** is only reachable from a native iOS app. A website cannot read it, so the web adapter reports itself unavailable and explains why.
- **Garmin Connect** data needs approval for the Garmin Connect Developer Program and a server that holds the OAuth secret. Without `VITE_GARMIN_BACKEND_URL` the adapter reports itself unavailable.

**What is built:** both sit behind one `HealthProvider` interface (`isAvailable`, `requestPermissions`, `fetch`). The integration screens show:
- connection status and last sync
- record counts and per-type permissions
- disconnect, with optional deletion of imported data
- a source priority order.

**De-duplication** (`lib/dedupe.ts`):
- The same source and record id updates in place.
- The same sport overlapping by at least 60 % from another source keeps one record, from the higher-priority source.
- Daily summaries are merged per metric by priority, never summed.

**Native path:** `lib/`, `data/`, `services/` and `store/` have no browser dependencies apart from storage. In an Expo build:
- implement `appleHealth.ts` with a HealthKit library, which needs the entitlement and a usage description
- swap storage for MMKV or AsyncStorage
- rebuild the screens with React Native primitives.

## Demo mode

Demo mode simulates a connected device so the app can be explored. It is offered at the end of onboarding, on the integration screens, and in Data & privacy.

- **Never stored as real device data.** Simulated records are stored as `source: "demo"`, never as `garmin` or `apple_health`.
- **Always labelled.** Simulated values carry a pink **Simulated** badge, and screens showing them display a banner.
- **Removed cleanly.** "Turn off and remove demo data" deletes all simulated records and leaves your own entries alone.

## Testing

- **Unit tests (60, Vitest):**
  - food scaling, recipes and label checks
  - energy equations, including the youth equations
  - macro totals matching the target
  - so-far vs full-day energy, and null activity and balance
  - session load and swim pace, and carbohydrate guidance
  - the competition plan, planned sessions and day type
  - de-duplication, the double-tap guard, and moving entries
  - import validation, export/import round trip, and migration from 1.1 data
  - under-18 safeguards
- **Browser suite (99 checks, `e2e/run.mjs`, headless Chromium):** runs against the production build.
  - Covers onboarding, navigation, food logging, the dashboard, activity and athlete features, integrations, analytics, settings, privacy, persistence and robustness (invalid input, offline, blocked storage).
  - PWA: the offline shell, every chunk precached, and the manifest and icons.
  - Accessibility: axe-core scans of the main screens in both themes, plus keyboard use.
  - Responsive layout at 320, 390, 768 and 1280 px.

The full QA report, with what was **not** tested, is in [TESTING.md](TESTING.md).

## Privacy and security

- **Everything stays on your device.** All data is in this browser's storage; there is no account, server or analytics.
- **Few outbound requests.** The only ones are Open Food Facts searches and barcode lookups, which carry only the query text or barcode.
- **Hidden from other people.** Other people and other websites cannot read Kinetic's data. Clearing the browser's site data deletes it. Safari can also remove website data that has gone unused for a while unless the site is added to the Home Screen, so install it and export a backup regularly.
- **Export and delete.** Full JSON export, validated import, and permanent delete are in Data & privacy. A privacy policy is in the app.
- **No secrets in the repository.** The repository holds no API keys, credentials or personal or health data. Screenshots and tests use synthetic demo data. `.gitignore` excludes `.env*` files (except `.env.example`), key files, test output and `kinetic-export-*.json` exports.
- **Dependencies are audited.** `npm audit` reports 0 known vulnerabilities as of 2026-12-08.

## Limitations

See also *Not tested* in [TESTING.md](TESTING.md).

- No live Apple Health or Garmin data on the web (see above). Demo mode stands in for it.
- Notification preferences are saved, but reminders need a native app or a push server.
- Camera barcode scanning depends on the browser's `BarcodeDetector`, which Safari on iPhone lacks. Typing the number works everywhere.
- Data is per device and per browser: there is no cloud backup or multi-device sync.
- The built-in food database is small on purpose. Wider coverage comes from Open Food Facts when online.
- Testing was done in Chromium. Safari on iPhone and screen readers were not tested by the developer tools used here.

## Technical decisions

| Decision | Why |
|---|---|
| Responsive web app and PWA, not Expo | It can be built, tested and hosted without Apple tooling, and it installs on iPhone from Safari. The logic stays portable. |
| Hash routing and relative base path | Works on any GitHub Pages sub-path, and a refresh never 404s. |
| Network-first pages, cached assets | A new deploy shows up on the next visit, and the app still opens offline. |
| Zustand with versioned `persist` | Small and typed, with built-in migrations so updates keep user data. |
| Hand-written SVG charts | Full control of the look, and a small bundle. |
| `demo` as its own data source | Simulated data can never be mistaken for real device data. |
| Rounding protein and fat first | The macros always add up to the calorie target. |
| Youth equations for under 18s | Adult equations ignore growth needs. |

## Version history

Full details are in [CHANGELOG.md](CHANGELOG.md).

- **1.2.0** (2026-12-08): refinement release.
  - Redesign and new logo; dashboard that separates estimated, recorded and missing data; youth energy equations.
  - Planned sessions, RPE and swim detail; Performance hub with competitions.
  - Hide-calories mode, customizable dashboard, profile photo, and installable PWA with offline support.
  - GitHub Pages deployment. No features removed.
- **1.1.0** (2026-12-02): QA release that fixed 30 issues.
- **1.0.0** (2026-12-02): first release.
