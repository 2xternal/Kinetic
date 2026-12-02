# Kinetic

Nutrition, training, energy expenditure and recovery in one app, built for competitive athletes.
Kinetic shows how what you eat lines up with what you burn and how you recover, with every number traceable to its source.

Version 1.1.0 is a responsive, mobile-first web app (React + TypeScript) designed to look and behave like a native iOS app.
The data layer, calculations and integration adapters are framework-agnostic so they can move into an Expo / React Native app unchanged (see *Native path*).

---

## Contents

1. [Features](#features)
2. [Install and run](#install-and-run)
3. [Technologies](#technologies)
4. [Architecture](#architecture)
5. [Data model](#data-model)
6. [Calculation methods](#calculation-methods)
7. [Food databases](#food-databases)
8. [Apple Health and Garmin](#apple-health-and-garmin)
9. [Demo mode](#demo-mode)
10. [Testing](#testing)
11. [Privacy and security](#privacy-and-security)
12. [Limitations](#limitations)
13. [Future work](#future-work)
14. [Technical decisions](#technical-decisions)
15. [Version history](#version-history)

---

## Features

**Home**: calorie ring against target; resting, active and total energy, each with a source badge (Garmin, Apple Health, Manual, Estimated or Simulated); energy balance; protein, carbohydrate and fat rings; water with one-tap +250/+500 ml and undo; steps; training and recovery overview (sessions, minutes, HRV, sleep, recovery score); data-driven insights; recent meals and workouts; a tappable 7-day intake vs. expenditure chart; quick re-log chips; a week strip and month calendar for picking any past day. Everything is derived from the store, so it updates as soon as data changes.

**Nutrition**: daily log by Breakfast, Lunch, Dinner, Snacks, plus Pre-workout and Post-workout in athlete mode. Tap an entry to edit serving or quantity, move it to another meal, duplicate it or delete it (with undo). Per-meal menu: copy from previous day, copy to today, save as a reusable meal. Micronutrient breakdown against FDA daily values.

**Add Food** (centre tab): search of the built-in USDA-based database and your own foods, with Open Food Facts results for packaged products when online. Recent, Frequent, Favorites, Saved meals and My foods lists. One-tap “+” logs the default serving. The detail sheet recalculates calories, macros and micronutrients live as serving unit or quantity changes. Barcode lookup by camera (where `BarcodeDetector` exists) or by typing the number. Quick add, custom food from a nutrition label (validated against Atwater energy), and a recipe builder.

**Activity / Athlete mode**: training vs. rest day (automatic or manual) that changes targets; swim, run, ride, strength and other sessions; several sessions per day with time, duration, intensity, distance, heart rate and notes; MET-based calorie estimate you can override; fueling around training (pre/post-workout intake); weekly volume by sport with week-over-week change, session load and swim distance; HRV, resting HR and sleep trends; a 28-day training-day vs. rest-day nutrition comparison (energy, balance, carbohydrate and protein in g/kg, water); manual entry of steps, resting/other energy, sleep, resting HR and HRV.

**Analytics**: Day, Week, Month, Year (monthly averages) and custom ranges up to two years. Average daily intake; energy in vs. out; macronutrient distribution (share of energy and stacked per-day energy); training frequency and minutes by sport; hydration vs. target; recovery and sleep; optional body-weight history with entry and deletion; a calendar coloured by energy balance; observations computed from your data; and a tappable history list.

**Integrations**: Apple Health and Garmin Connect cards showing status, last sync, stored record counts, manual sync, per-data-type permissions, disconnect (optionally deleting imported data), and a reorderable data-source priority.

**Onboarding and settings**: eight-step onboarding (units, name/age/sex, height/weight, sport/activity/training frequency, goal, nutrition preferences, wearables) with optional steps skippable. Profile editing, goals and custom targets, athlete mode, micronutrient tracking, light/dark/system appearance, metric/imperial units, notification preferences, privacy controls, JSON export/import, delete everything, and demo-mode controls.

**Under-18 safeguards**: the weight-loss goal is hidden, deficits are never applied, custom energy targets start at 1,500 kcal, and under-fueling insights point to a sports dietitian rather than suggesting restriction.

## Install and run

Requires Node 18+.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 42 unit tests (Vitest)
npm run typecheck  # strict TypeScript check
npm run e2e        # production build + 81 Playwright end-to-end checks
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

Optional environment variables (`.env.local`, never committed):

| Variable | Purpose |
|---|---|
| `VITE_GARMIN_BACKEND_URL` | Base URL of the Garmin token-exchange backend. Without it the Garmin adapter reports itself unavailable. |

No API keys are needed for the shipped features. Open Food Facts requires none. Copy `.env.example` to `.env.local` to set the variable above.

Kinetic is also an installable PWA: the production build ships a web app manifest, icon and a service worker that caches the app shell so it opens offline. The service worker registers only in production builds served over http(s).

## Technologies

React 18, TypeScript 5 (strict), Vite 5, Zustand 4 (state + `persist`), lucide-react (icons), Vitest + jsdom (tests). Charts, rings and calendar are small hand-written SVG components, which keeps the bundle near 100 kB gzipped and the visual language consistent.

## Architecture

```
src/
  types.ts                 Domain types (Food, FoodEntry, Workout, DailyMetrics, Profile…)
  lib/                     Pure logic, no React
    nutrition.ts           Scaling, totals, recipe→food, macro split, label validation
    energy.ts              BMR, METs, source merging, day energy, targets
    dedupe.ts              Workout and daily-summary de-duplication
    insights.ts            Fueling/recovery observations
    dates.ts, units.ts, download.ts, id.ts
  data/foods.ts            Offline USDA-derived food database + ranked search
  services/
    openFoodFacts.ts       Search and barcode lookup, mapping to Food
    integrations/          HealthProvider interface, Apple Health and Garmin adapters, demo generator
  store/
    useStore.ts            Zustand store: data, actions, persistence, sync orchestration
    selectors.ts           summarizeDay(): one place that derives a day's totals, energy, targets
    storage.ts             localStorage with in-memory fallback
  components/              Design-system primitives (Sheet, Confirm, Segmented, Toggle, Stepper,
                           NumberField, Ring, BarChart, LineChart, Donut, DateStrip, MonthCalendar)
  screens/                 Home, Nutrition, AddFood, Activity, Analytics, Integrations, Profile,
                           Settings sub-screens, Onboarding; feature folders for food/ activity/ profile/
  router.ts                Tab + push-stack navigation; tab synced to the URL hash
  styles/app.css           Design tokens (light/dark), layout and components
```

Principles: all calculations are pure functions in `lib/` and are unit-tested; screens read raw data and call `summarizeDay`, so there is no cached derived state to go stale; logged entries store a snapshot of the food, so editing or deleting a custom food never rewrites history.

## Data model

Persisted under the `kinetic-store` key (schema version 1, migrations via Zustand `persist`):

| Collection | Shape (abridged) | Notes |
|---|---|---|
| `profile` | age, heightCm, weightKg, sex, sport, activityLevel, trainingDaysPerWeek, goal, dietPrefs, units, wearables, athleteMode, trackMicros, targetOverrides | Body data optional |
| `settings` | theme, notifications, privacy, demoMode, sourcePriority | |
| `entries` | id, date, meal, food (snapshot), servingLabel, servingGrams, quantity, createdAt, demo? | grams = servingGrams × quantity |
| `customFoods` | id, name, brand, per100, servings[], source: custom/recipe, barcode? | |
| `savedMeals` | id, name, items[] | |
| `workouts` | id, date, start, durationMin, type, intensity, kcal, distanceKm, avgHr, notes, source, externalId?, simulates? | |
| `daily` | date, source, restingKcal, activeKcal, steps, restingHr, avgHr, hrv, sleepMin, recovery, simulates? | one row per (date, source) |
| `water`, `weights`, `dayTypes`, `favorites`, `connections` | | |

All values are stored metric (kg, cm, ml, km, kcal) and converted only for display.

## Calculation methods

- **Food scaling**: nutrients are stored per 100 g; an entry's value is `per100 × grams / 100`. Unknown micronutrients stay *unknown* rather than zero.
- **Label entry**: per-serving values are converted to per-100 g (`× 100 / servingGrams`) and checked against Atwater factors (4/4/9 kcal/g); large mismatches are rejected with an explanation.
- **Recipes**: ingredient totals divided by total weight give per-100 g values; one portion = total weight / portions.
- **Resting energy**: Mifflin-St Jeor, `10W + 6.25H − 5A + 5` (male) or `− 161` (female); “prefer not to say” uses the midpoint `− 78`. Device or manual resting energy replaces the estimate when present.
- **Workout energy**: net active kcal = `(MET − 1) × kg × hours`, with METs from the Compendium of Physical Activities by sport and intensity. Editable.
- **Total expenditure**: resting + active. Active = the chosen source's daily active energy (which already includes that device's workouts) + sessions from *other* sources. Manual daily active is “activity outside logged sessions”, so manual sessions are always added.
- **Energy balance**: intake − total expenditure.
- **Targets**: BMR × activity factor (1.2–1.9) × goal factor (performance/maintain 1.0, gain 1.1, lose 0.85). Athlete mode: ×1.10 on training days, ×0.92 on rest days. Adult deficits floored at 1.2 × BMR; under-18s never get a deficit. Protein 1.6–2.0 g/kg by goal, fat 27 % of energy, carbohydrate the remainder. Water 35 ml/kg + 500 ml per training hour. Overrides win, and carbohydrate is recomputed from what's left.
- **Session load**: minutes × intensity weight (1–4), similar to session-RPE.

## Food databases

- **Built-in (offline)**: ~90 common foods including sports-nutrition items, per-100 g values from USDA FoodData Central (SR Legacy / Foundation), with USDA household serving weights. A unit test checks every item's energy against its macros.
- **Open Food Facts**: text search (`/cgi/search.pl`) and barcode lookup (`/api/v2/product/{code}`), no key needed. kJ is converted to kcal when kcal is missing; salt is converted to sodium (÷ 2.5). Requests time out after 7 s and fall back to the offline database with a visible notice. Data is ODbL-licensed.
- **USDA live search (future)**: FoodData Central's API needs a key; it should be proxied through a backend so the key never ships in the client.

## Apple Health and Garmin

Both sit behind the `HealthProvider` interface (`isAvailable`, `requestPermissions`, `fetch`), so the UI and sync logic don't change when the real adapters are switched on.

**Apple Health (HealthKit)** is only reachable from a native iOS app. In the Expo build, implement `appleHealth.ts` with `@kingstinct/react-native-healthkit` (or `react-native-health`), map resting/active energy, steps, heart rate, resting HR, HRV (SDNN), workouts (including swimming) and sleep analysis, and store each sample's UUID as `externalId`. Needs the HealthKit entitlement and `NSHealthShareUsageDescription`. On the web the adapter reports itself unavailable and says why.

**Garmin Connect** data is only available through the Garmin Connect Developer Program (Health/Activity API), which requires approval and OAuth with a server-held consumer secret. The adapter expects a backend that handles consent, receives Garmin's push summaries, and serves `GET /api/garmin/summaries?from=&to=`, returning `{ daily, workouts }` in Kinetic's shapes with Garmin `summaryId` as `externalId`. Set `VITE_GARMIN_BACKEND_URL` to enable.

**Sync and de-duplication** (`lib/dedupe.ts`):
1. Same source + same `externalId` → update in place (re-syncs never duplicate).
2. Same sport with ≥ 60 % time overlap from a different source → one record kept, from the higher-priority source. Manual entries are also checked against each other.
3. Daily summaries are keyed by (date, source) and merged per metric by priority, never summed.

Permission management lets the user choose which data types are read; heart-rate and sleep storage can be turned off in privacy settings, which strips them during import.

## Demo mode

Because live HealthKit and Garmin access isn't possible here, Kinetic includes a demonstration mode, offered at the end of onboarding, on each integration's connect sheet, and in Data & privacy.

- Every simulated record has `source: "demo"` and `simulates: "garmin" | "apple_health"`. Nothing simulated is ever stored as `garmin` or `apple_health`.
- Simulated data shows a purple “Simulated” badge wherever it appears, and screens containing it show a banner.
- The generator is deterministic per date, so a demo “sync” updates existing records. Both simulated devices describe the same sessions with slightly different timing, so you can watch cross-device de-duplication work.
- Sample meals and water are flagged `demo: true`. “Turn off and remove demo data” deletes all of it and leaves your own entries alone.

## Testing

```bash
npm test           # unit tests
npm run e2e        # end-to-end suite (needs Playwright with Chromium installed)
```

42 unit tests cover food scaling and serving changes, totals, label conversion, recipes, macro split, input validation, database consistency, search ranking, Mifflin-St Jeor, MET estimates, source merging, double-count prevention, targets (training/rest, under-18, deficit floor, overrides, defaults), workout and daily de-duplication, demo labeling and idempotent re-sync, store create/edit/duplicate/delete, persistence and rehydration, manual duplicate blocking, demo removal, export/import round-trip, unavailable-integration errors, Open Food Facts mapping, and the under-18 safeguards.

`e2e/run.mjs` runs 81 checks against the production build in headless Chromium: onboarding, navigation, food logging, dashboard, activity, integrations, analytics, settings, privacy (export, import, delete-all), persistence across reload, robustness (invalid input, offline, storage blocked, service-worker offline shell), accessibility (axe-core scans of the six main screens in both themes, keyboard operation) and responsive layout at 320, 390, 768 and 1280 px. Results go to `e2e/results.json` and screenshots to `e2e/screenshots/` (both git-ignored).

The full QA report for 1.1.0, with every check, the bugs found and fixed, and what was not tested, is in [TESTING.md](TESTING.md).

## Privacy and security

- All data stays on the device in browser storage. There is no account or server in this version.
- The only outbound requests are Open Food Facts searches and barcode lookups, which contain only the query text or barcode.
- Health permissions are requested per data type, and only the types needed are on by default (energy, steps, workouts).
- Heart rate/HRV and sleep can be excluded from storage.
- Full JSON export and permanent delete are in Data & privacy.
- Secrets (Garmin consumer secret, USDA key) must live on a server; the client only knows a backend URL.
- If storage is blocked (private browsing, sandboxed preview), Kinetic keeps working in memory and warns that data won't persist.

## Limitations

See also *Not tested* in [TESTING.md](TESTING.md).


- Web build: no HealthKit, and Garmin needs an approved backend, so live wearable sync is unavailable here and demo mode stands in for it.
- Notification preferences are saved, but scheduled reminders need the native app.
- Camera barcode scanning depends on the browser's `BarcodeDetector` (Chrome on Android and some desktops); elsewhere the number is typed.
- In the hosted preview, outbound requests and downloads are restricted by the sandbox, so Open Food Facts shows its offline notice and export falls back to a copy-able text view.
- Data is per device; there is no cloud backup or multi-device sync.
- The built-in database is intentionally small (common whole foods and sports items).

## Future work

Expo / React Native app with HealthKit; Garmin backend and webhook ingestion; encrypted cloud sync and accounts; USDA live search via proxy; adaptive expenditure estimation from intake and weight trend; meal photo logging; planned sessions with carbohydrate periodization; coach/dietitian sharing; push reminders; localization.

### Native path

`lib/`, `data/`, `services/` and `store/` have no DOM dependencies apart from the storage adapter. For Expo: swap `storage.ts` for an AsyncStorage/MMKV `StateStorage`, implement `appleHealth.ts` with a HealthKit library, rebuild `components/` and `screens/` with React Native primitives (the design tokens map one-to-one), and use `expo-camera` for barcodes.

## Technical decisions

| Decision | Why |
|---|---|
| Responsive web app, not Expo | This environment can't build or preview native iOS. The web build runs anywhere and keeps the logic portable. |
| Zustand + `persist` | Small, typed, no boilerplate, built-in versioned persistence. |
| Hand-written SVG charts | Full control of the look, tap-friendly tooltips, no heavy chart dependency. |
| Per-100 g storage + food snapshot in each entry | Exact recalculation for any serving, and history that never changes retroactively. |
| Source priority instead of summing | Two devices reporting the same day must not double the energy. |
| `demo` as its own source | Guarantees simulated data can never be mistaken for real wearable data. |
| Offline database first, online second | Logging works without a connection and results appear instantly. |

## Repository and security

- `.gitignore` excludes dependencies, builds, logs, coverage, all `.env*` files except `.env.example`, key and certificate files, test output and any `kinetic-export-*.json` data export.
- The repository contains no API credentials and no personal health data. Demo data is generated at runtime, and test fixtures are synthetic.
- Keep the repository private, and never commit a real data export.

## Version history

Full details in [CHANGELOG.md](CHANGELOG.md).

- **1.1.0** (2026-12-02): QA release. Fixed 30 issues found in testing (under-18 safeguards, duplicate and demo data, invalid input, persistence after delete-all, accessibility and contrast, small-screen layout, offline handling), added the end-to-end suite and PWA support. No features removed.
- **1.0.0** (2026-12-02): first release covering dashboard, food logging, athlete mode, analytics, integration architecture with demo mode, onboarding, settings, tests and documentation.
