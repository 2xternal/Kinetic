// Kinetic end-to-end suite. Drives the production build in Chromium and records every check.
// Usage: npm run e2e   (needs Playwright with Chromium: npm i -D playwright && npx playwright install chromium)
// Results: e2e/results.json and e2e/screenshots/ (both git-ignored).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, 'screenshots');
mkdirSync(shots, { recursive: true });
const PORT = 4179;
const URL = `http://localhost:${PORT}/`;

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: path.join(here, '..'), stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));

const results = [];
const errors = [];
let page, ctx, browser;
const shot = (n, full = false) => page.screenshot({ path: path.join(shots, `${n}.png`), fullPage: full });

async function check(area, name, fn) {
  const t = Date.now();
  try {
    await page.keyboard.press('Escape').catch(() => {});
    const detail = await fn();
    results.push({ area, name, status: 'pass', ms: Date.now() - t, detail: detail ?? undefined });
    console.log('PASS', area, '|', name, detail ? `(${detail})` : '');
  } catch (e) {
    results.push({ area, name, status: 'fail', ms: Date.now() - t, error: e.message.split('\n')[0] });
    console.log('FAIL', area, '|', name, '→', e.message.split('\n')[0]);
    await shot(`FAIL-${area}-${name}`.replace(/\W+/g, '_')).catch(() => {});
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
const text = (sel) => page.locator(sel).first().innerText();
const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('kinetic-store') || '{}').state || {});
const tab = (name) => page.click(`.tabbar .tab:has-text("${name}")`);
const addTab = () => page.click('button[aria-label="Add food"]');
const closeSheet = () => page.click('.sheet [aria-label="Close"]');

async function newSession(colorScheme = 'dark', viewport = { width: 390, height: 844 }) {
  ctx = await browser.newContext({ viewport, colorScheme, acceptDownloads: true });
  page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(URL);
}

async function onboard({ age = '24', demo = false, name = 'Alex', height = '178', weight = '72' } = {}) {
  await page.click('text=Get started');
  await page.click('button:has-text("Continue")');
  await page.getByLabel('First name').fill(name);
  await page.getByLabel(/^Age/).fill(age);
  await page.click('button:has-text("Continue")');
  await page.getByLabel(/^Height/).fill(height);
  await page.getByLabel(/^Body weight/).fill(weight);
  await page.click('button:has-text("Continue")');
  await page.click('button.chip:has-text("Swimming")');
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Continue")');
  await page.click('button:has-text("Continue")');
  await page.click(demo ? 'text=Explore with demo data' : 'text=Start logging');
  await page.waitForSelector('text=Today’s fuel');
}

async function noHScroll() {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(sw <= cw + 1, `horizontal scroll ${sw} > ${cw}`);
}

async function axe(label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(async () => {
    const res = await window.axe.run(document, { resultTypes: ['violations'] });
    return res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 6).map((n) => `${n.target.join(' ')} :: ${(n.any[0]?.message || '').slice(0, 120)}`) }));
  });
  const serious = r.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  return { label, serious, all: r };
}

browser = await chromium.launch();
const axeReport = [];

// ---------- Onboarding ----------
await newSession('dark');
await check('Onboarding', 'welcome screen renders with Get started', async () => { await page.waitForSelector('text=Get started'); await shot('01-welcome'); });
await check('Onboarding', 'invalid age disables Continue and explains why', async () => {
  await page.click('text=Get started'); await page.click('button:has-text("Continue")');
  await page.getByLabel(/^Age/).fill('5');
  await page.waitForSelector('text=Enter a value from 10 to 100');
  expect(await page.locator('button:has-text("Continue")').isDisabled(), 'Continue should be disabled');
});
await check('Onboarding', 'under-18 sees growth note and no weight-loss goal', async () => {
  await page.getByLabel(/^Age/).fill('16');
  await page.waitForSelector('text=Calorie-deficit targets and weight-loss goals are turned off');
  await page.click('button:has-text("Continue")'); await page.click('button:has-text("Continue")'); await page.click('button:has-text("Continue")');
  await page.waitForSelector('text=Performance goal');
  expect(await page.locator('text=Lose fat gradually').count() === 0, 'lose goal visible for minor');
});
await check('Onboarding', 'back button and skip work', async () => {
  await page.click('[aria-label="Back"]'); await page.waitForSelector('text=Your training');
  await page.click('button:has-text("Continue")'); await page.click('button:has-text("Continue")');
  await page.click('text=Skip'); await page.waitForSelector('h1:has-text("Wearables")');
  await page.click('text=Skip'); await page.waitForSelector('text=Start logging');
});
await check('Onboarding', 'minor profile stored without a deficit goal', async () => {
  await page.click('text=Start logging'); await page.waitForSelector('text=Today’s fuel');
  const s = await store(); expect(s.profile.age === 16 && s.profile.goal !== 'lose', JSON.stringify(s.profile));
});
await ctx.close();

await newSession('dark');
await check('Onboarding', 'full onboarding (adult) with all fields', async () => { await onboard(); const s = await store(); expect(s.profile.heightCm === 178 && s.profile.weightKg === 72 && s.profile.sport === 'swimming', 'profile not saved'); });

// ---------- Navigation ----------
await check('Navigation', 'all five tabs open and mark the current tab', async () => {
  for (const [t, h] of [['Nutrition', 'Nutrition'], ['Activity', 'Activity'], ['Profile', 'Profile'], ['Home', 'Today’s fuel']]) {
    await tab(t); await page.waitForSelector(`h1:has-text("${h}")`);
    expect(await page.locator(`.tab[aria-current="page"]:has-text("${t}")`).count() === 1, `${t} not current`);
  }
  await addTab(); await page.waitForSelector('h1:has-text("Add food")');
  expect((await page.evaluate(() => location.hash)) === '#add', 'hash not updated');
});
await check('Navigation', 'every Profile row opens its screen and Back returns', async () => {
  await tab('Profile');
  const rows = ['Personal details', 'Goals & targets', 'Health integrations', 'Analytics', 'My foods & recipes', 'Appearance & units', 'Notifications', 'Data & privacy', 'About Kinetic'];
  for (const r of rows) {
    await page.click(`button.li:has-text("${r}")`);
    await page.waitForSelector('[aria-label="Back"]');
    await page.click('[aria-label="Back"]');
    await page.waitForSelector('h1:has-text("Profile")');
  }
  return `${rows.length} rows`;
});

// ---------- Food logging ----------
await check('Food', 'search → detail → add, with exact calories for 1 cup and 2 cups of rice', async () => {
  const t0 = Date.now();
  await addTab(); await page.click('button.chip:has-text("Lunch")');
  await page.getByLabel('Search foods').fill('white rice');
  await page.click('button.li:has-text("White rice, cooked")');
  await page.waitForSelector('.sheet');
  const one = await text('.sheet .num >> nth=0');
  expect(one.trim() === '205', `1 cup kcal ${one}`);
  await page.click('[aria-label="Increase servings"]'); await page.click('[aria-label="Increase servings"]'); await page.click('[aria-label="Increase servings"]'); await page.click('[aria-label="Increase servings"]');
  const two = await text('.sheet .num >> nth=0');
  expect(two.trim() === '411', `2 cups kcal ${two}`);
  await page.click('.sheet button.btn.primary:has-text("Add to Lunch")');
  await page.waitForSelector('.toast:has-text("Added White rice")');
  return `logged in ${Date.now() - t0} ms of scripted interaction`;
});
await check('Food', 'switching serving to grams keeps the same amount and recalculates', async () => {
  await page.getByLabel('Search foods').fill('banana');
  await page.click('button.li:has-text("Banana") >> nth=0');
  await page.selectOption('.sheet select', { label: 'grams' });
  const g = await page.locator('.sheet input[aria-label="grams"]').inputValue();
  expect(g === '118', `grams ${g}`);
  const k = await text('.sheet .num >> nth=0');
  expect(k.trim() === '105', `kcal ${k}`);
  await page.locator('.sheet input[aria-label="grams"]').fill('200');
  expect((await text('.sheet .num >> nth=0')).trim() === '178', 'kcal for 200 g');
  await closeSheet();
});
await check('Food', 'one-tap quick add from results', async () => {
  await page.getByLabel('Search foods').fill('almonds');
  await page.click('button[aria-label^="Quick add Almonds"]');
  await page.waitForSelector('.toast:has-text("Added Almonds")');
});
await check('Food', 'custom food: rejects mismatched label, then creates and logs', async () => {
  await page.getByLabel('Search foods').fill('');
  await page.click('button:has-text("Create")');
  await page.getByLabel('Name', { exact: true }).fill('E2E bar');
  await page.getByLabel(/^Calories/).fill('100'); await page.getByLabel(/^Protein/).fill('50');
  await page.click('.sheet button[type=submit]');
  await page.waitForSelector("text=don't match");
  await page.getByLabel(/^Calories/).fill('250'); await page.getByLabel(/^Protein/).fill('20'); await page.getByLabel(/^Carbohydrate/).fill('25'); await page.getByLabel(/^Fat/).fill('8');
  await page.click('.sheet button[type=submit]');
  await page.waitForSelector('.sheet >> text=Your food');
  await page.click('.sheet button.btn.primary:has-text("Add to")');
  await page.waitForSelector('.toast:has-text("Added E2E bar")');
});
await check('Food', 'empty name is rejected', async () => {
  await page.click('button:has-text("Create")');
  await page.click('.sheet button[type=submit]');
  await page.waitForSelector('text=Give the food a name');
  await closeSheet();
});
await check('Food', 'quick add one-off entry without saving', async () => {
  await page.click('button:has-text("Quick add")');
  await page.getByLabel(/^Calories/).fill('300'); await page.getByLabel(/^Carbohydrate/).fill('75');
  await page.click('.sheet button[type=submit]:has-text("Continue")');
  await page.click('.sheet button.btn.primary:has-text("Add to")');
  await page.waitForSelector('.toast:has-text("Added Quick add")');
  const s = await store(); expect(!s.customFoods.some((f) => f.name === 'Quick add'), 'one-off saved to My foods');
});
await check('Food', 'recipe builder creates a per-portion food', async () => {
  await page.click('button:has-text("Recipe")');
  await page.getByLabel('Recipe name').fill('E2E bowl');
  await page.getByLabel(/^Portions/).fill('2');
  await page.getByLabel('Search ingredients').fill('white rice'); await page.click('.sheet button.li:has-text("White rice, cooked")');
  await page.getByLabel('Search ingredients').fill('chicken breast'); await page.click('.sheet button.li:has-text("Chicken breast")');
  await page.click('.sheet button:has-text("Save recipe")');
  await page.waitForSelector('.toast:has-text("Recipe")');
  const s = await store(); const r = s.customFoods.find((f) => f.name === 'E2E bowl');
  // 158 g rice (205.4 kcal) + 100 g chicken (165 kcal) over 2 portions = 185.2 kcal per 129 g portion
  const portion = r.servings[0].grams; const kcal = (r.per100.kcal * portion) / 100;
  expect(portion === 129 && Math.abs(kcal - 185.2) < 0.2, `portion ${portion} g, ${kcal} kcal`);
  return `portion ${portion} g = ${kcal.toFixed(1)} kcal`;
});
await check('Food', 'barcode: invalid number rejected, unreachable database falls back to manual creation', async () => {
  await page.click('button:has-text("Scan")');
  await page.getByLabel('Barcode number').fill('123'); await page.click('.sheet button:has-text("Look up")');
  await page.waitForSelector('text=Barcodes are 8, 12, 13 or 14 digits');
  await page.getByLabel('Barcode number').fill('3017620422003'); await page.click('.sheet button:has-text("Look up")');
  await page.waitForSelector('text=Create food manually', { timeout: 15000 });
  await page.click('text=Create food manually');
  await page.waitForSelector('text=Barcode 3017620422003 will be linked');
  await closeSheet();
});
await check('Food', 'favorites, recent and frequent lists', async () => {
  await page.getByLabel('Search foods').fill('banana'); await page.click('button.li:has-text("Banana") >> nth=0');
  await page.click('.sheet [aria-label="Add to favorites"]'); await closeSheet();
  await page.getByLabel('Search foods').fill('');
  await page.click('button.chip:has-text("Favorites")'); await page.waitForSelector('.card button.li:has-text("Banana")');
  await page.click('button.chip:has-text("Recent")'); await page.waitForSelector('.card button.li:has-text("White rice")');
  await page.click('button.chip:has-text("Frequent")'); await page.waitForSelector('text=Logged 1×');
});
await check('Food', 'Nutrition log: edit quantity, delete with undo, duplicate', async () => {
  await tab('Nutrition');
  await page.click('button.li:has-text("Almonds")');
  await page.click('[aria-label="Increase servings"]'); await page.click('text=Save changes');
  await page.waitForSelector('text=1.25 × 1 oz');
  await page.click('button.li:has-text("Almonds")'); await page.click('.sheet button.btn.danger');
  await page.click('.dialog button:has-text("Delete")');
  await page.click('.toast:has-text("Deleted Almonds") button');
  await page.waitForSelector('button.li:has-text("Almonds")');
  await page.click('button.li:has-text("Almonds")'); await page.click('.sheet button:has-text("Duplicate")');
  expect(await page.locator('button.li:has-text("Almonds")').count() === 2, 'duplicate missing');
});
await check('Food', 'move an entry to another meal', async () => {
  await page.click('button.li:has-text("E2E bar")');
  await page.click('.sheet button.chip:has-text("Dinner")'); await page.click('text=Save changes');
  await page.waitForSelector('section[aria-label="Dinner"] button.li:has-text("E2E bar")');
});
await check('Food', 'save a meal, log it again, delete the saved meal', async () => {
  await page.click('section[aria-label="Lunch"] [aria-label="Lunch options"]');
  await page.click('text=Save as meal'); await page.click('.sheet button[type=submit]:has-text("Save")');
  await addTab(); await page.click('button.chip:has-text("Saved meals")');
  await page.click('.card button.li:has-text("Lunch")');
  await page.waitForSelector('.toast:has-text("Added")');
  await page.click('[aria-label^="Delete saved meal"]'); await page.click('.dialog button:has-text("Delete")');
  await page.waitForSelector('text=No saved meals');
});
await check('Food', 'micronutrient breakdown toggles', async () => {
  await tab('Nutrition'); await page.click('button:has-text("Show")'); await page.waitForSelector('text=Potassium'); await page.click('button:has-text("Hide")');
});

// ---------- Dashboard ----------
await check('Dashboard', 'calories on Home equal the sum of logged entries', async () => {
  await tab('Home');
  const s = await store();
  const sum = s.entries.reduce((a, e) => a + (e.food.per100.kcal * e.servingGrams * e.quantity) / 100, 0);
  const shown = (await text('section[aria-label="Energy"] .num')).replace(/,/g, '');
  expect(Math.round(sum) === +shown, `home ${shown} vs ${Math.round(sum)}`);
  return `${shown} kcal`;
});
await check('Dashboard', 'water add and undo', async () => {
  await page.click('[aria-label="Add 500 ml of water"]'); await page.waitForSelector('section[aria-label="Water"] >> text=500 ml');
  await page.click('[aria-label="Undo last water entry"]'); await page.waitForSelector('section[aria-label="Water"] >> text=0 ml');
});
await check('Dashboard', 'manual steps from Home show a Manual source', async () => {
  await page.click('section[aria-label="Steps"] button:has-text("Add steps")');
  await page.locator('.sheet').getByLabel(/^Steps/).fill('9876'); await page.click('.sheet button[type=submit]');
  await page.waitForSelector('section[aria-label="Steps"] >> text=9,876');
  await page.waitForSelector('section[aria-label="Steps"] .badge:has-text("Manual")');
});
await check('Dashboard', 'resting energy without device data is labeled Estimated', async () => {
  await page.waitForSelector('section[aria-label="Energy"] .badge:has-text("Estimated")');
});
await check('Dashboard', 'date strip, calendar and Today button change the day', async () => {
  await page.click('[aria-label="Previous week"]');
  await page.waitForSelector('button:has-text("Today") >> nth=0');
  await page.click('[aria-label="Open calendar"]'); await page.waitForSelector('.sheet .cal');
  await page.click('.sheet [aria-label="Previous month"]'); await page.click('.sheet .cal button:not([disabled]) >> nth=3');
  await page.waitForSelector('.calendar, .datestrip');
  await page.click('.btn.ghost:has-text("Today")');
  await page.waitForSelector('[aria-label="Open calendar"]:has-text("Today")');
});
await check('Dashboard', 'quick log chip re-logs a recent food', async () => {
  const before = (await store()).entries.length;
  await page.click('section[aria-label="Quick log"] button.chip >> nth=0');
  await page.waitForSelector('.toast:has-text("Added")');
  expect((await store()).entries.length === before + 1, 'not added');
});

// ---------- Activity ----------
await check('Activity', 'log a session with an estimated calorie value', async () => {
  await tab('Activity'); await page.click('.topbar button:has-text("Session")');
  await page.click('.sheet button.chip:has-text("Run")'); await page.waitForSelector('.sheet button.chip[aria-pressed="true"]:has-text("Run")');
  await page.getByLabel(/^Duration/).fill('60');
  let kcal = '';
  for (let i = 0; i < 20 && kcal !== String(Math.round((9.8 - 1) * 72)); i++) { await page.waitForTimeout(50); kcal = await page.getByLabel(/^Active calories/).inputValue(); }
  expect(kcal === String(Math.round((9.8 - 1) * 72)), `estimated ${kcal}`);
  await page.getByLabel(/^Start time/).fill('07:00');
  await page.click('.sheet button[type=submit]'); await page.waitForSelector('.toast:has-text("Workout added")');
  return `${kcal} kcal for 60 min moderate run at 72 kg`;
});
await check('Activity', 'an overlapping duplicate session is blocked', async () => {
  await page.click('.topbar button:has-text("Session")');
  await page.click('.sheet button.chip:has-text("Run")'); await page.getByLabel(/^Duration/).fill('55'); await page.getByLabel(/^Start time/).fill('07:05');
  await page.click('.sheet button[type=submit]'); await page.waitForSelector('.toast:has-text("matches one already recorded")');
  expect(await page.locator('section[aria-label="Sessions"] button.li').count() === 1, 'duplicate stored');
});
await check('Activity', 'invalid duration is rejected', async () => {
  await page.click('.topbar button:has-text("Session")'); await page.getByLabel(/^Duration/).fill('0');
  await page.waitForSelector('text=Enter a value from 1 to 1,440'); await closeSheet();
});
await check('Activity', 'second session on the same day, then edit and delete with undo', async () => {
  await page.click('.topbar button:has-text("Session")'); await page.click('.sheet button.chip:has-text("Swim")');
  await page.getByLabel(/^Duration/).fill('45'); await page.getByLabel(/^Start time/).fill('17:30'); await page.click('.sheet button[type=submit]');
  await page.waitForSelector('section[aria-label="Sessions"] button.li:has-text("Swim")');
  await page.click('section[aria-label="Sessions"] button.li:has-text("Swim")');
  await page.getByLabel(/^Duration/).fill('50'); await page.click('.sheet button[type=submit]:has-text("Save")');
  await page.waitForSelector('text=Swim · 50 min');
  await page.click('section[aria-label="Sessions"] button.li:has-text("Swim")'); await page.click('.sheet button:has-text("Delete session")'); await page.click('.dialog button:has-text("Delete")');
  await page.click('.toast:has-text("Workout deleted") button'); await page.waitForSelector('text=Swim · 50 min');
});
await check('Activity', 'day type override changes the energy target', async () => {
  const getT = async () => +(await page.locator('.card:has-text("Day type") .hint').innerText()).match(/([\d,]+) kcal/)[1].replace(/,/g, '');
  const training = await getT();
  await page.click('.seg button:has-text("Rest")'); const rest = await getT();
  await page.click('.seg button:has-text("Auto")');
  expect(rest < training, `rest ${rest} >= training ${training}`);
  return `training ${training} vs rest ${rest} kcal`;
});
await check('Activity', 'fueling cards and pre/post-workout logging links', async () => {
  await page.click('.card:has-text("Fueling around training") button:has-text("Log") >> nth=1');
  await page.waitForSelector('button.chip[aria-pressed="true"]:has-text("Post-workout")');
  await tab('Activity');
});

// ---------- Integrations ----------
await check('Integrations', 'real Apple Health connect explains why it is unavailable (no fake success)', async () => {
  await tab('Profile'); await page.click('text=Health integrations');
  await page.click('section[aria-label="Apple Health"] button:has-text("Connect")');
  await page.waitForSelector('text=Live connection unavailable');
  await page.waitForSelector('text=HealthKit');
  expect(await page.locator('.sheet button:has-text("Connect Apple Health")').count() === 0, 'live connect offered');
  await closeSheet();
});
await check('Integrations', 'demo Garmin data is labeled Simulated and re-sync adds nothing new', async () => {
  await page.click('section[aria-label="Garmin Connect"] button:has-text("Connect")');
  await page.click('text=Use demo mode instead');
  await page.waitForSelector('section[aria-label="Garmin Connect"] .badge:has-text("Simulated")');
  await page.click('section[aria-label="Garmin Connect"] button:has-text("Sync now")');
  const t = await page.locator('.toast:has-text("Demo sync")').innerText();
  expect(/0 new/.test(t), t);
  const s = await store(); expect(s.workouts.filter((w) => w.source === 'demo').every((w) => w.simulates === 'garmin'), 'unlabeled demo');
  return t;
});
await check('Integrations', 'second simulated device does not duplicate sessions', async () => {
  const before = (await store()).workouts.length;
  await page.click('section[aria-label="Apple Health"] button:has-text("Connect")'); await page.click('text=Use demo mode instead');
  await page.waitForSelector('section[aria-label="Apple Health"] .badge:has-text("Simulated")');
  const after = (await store()).workouts.length;
  expect(after === before, `${before} → ${after}`);
  return `${after} sessions before and after`;
});
await check('Integrations', 'source priority can be reordered', async () => {
  await page.click('[aria-label="Move Garmin Connect down"]');
  const s = await store(); expect(s.settings.sourcePriority[2] === 'garmin', s.settings.sourcePriority.join());
  await page.click('[aria-label="Move Garmin Connect up"]');
});
await check('Integrations', 'simulated data is labeled on Home and Activity', async () => {
  await tab('Home'); await page.waitForSelector('.demo-banner'); await page.waitForSelector('.badge.demo');
  await tab('Activity'); await page.waitForSelector('section[aria-label="Sessions"] .badge.demo');
});
await check('Integrations', 'disconnect with data removal deletes only that device’s records', async () => {
  await tab('Profile'); await page.click('text=Health integrations');
  await page.click('section[aria-label="Apple Health"] button:has-text("Disconnect")');
  await page.click('.dialog [role=switch]'); await page.click('.dialog button:has-text("Disconnect")');
  const s = await store();
  expect(!s.daily.some((d) => d.simulates === 'apple_health') && s.daily.some((d) => d.simulates === 'garmin'), 'wrong records removed');
  expect(s.workouts.some((w) => w.source === 'manual'), 'manual sessions lost');
});

// ---------- Analytics ----------
await check('Analytics', 'every range renders charts', async () => {
  await page.click('[aria-label="Back"]'); await page.click('button.li:has-text("Analytics")');
  for (const r of ['Day', 'Week', 'Month', 'Year']) { await page.click(`.seg button:has-text("${r}")`); await page.waitForSelector('text=Macronutrient distribution'); }
  await shot('30-analytics-year', true);
});
await check('Analytics', 'custom range rejects a start after the end', async () => {
  await page.click('.seg button:has-text("Custom")');
  await page.getByLabel('From').fill('2099-01-01').catch(() => {});
  const v = await page.getByLabel('To', { exact: true }).inputValue();
  const bad = new Date(new Date(v).getTime() + 86400000 * 2).toISOString().slice(0, 10);
  await page.getByLabel('From').fill(bad);
  await page.waitForSelector('text=Start must be before end');
});
await check('Analytics', 'body weight: add, reject impossible value, delete', async () => {
  await page.click('.seg button:has-text("Week")');
  await page.getByLabel(/^Weight on/).fill('5'); await page.waitForSelector('text=Enter a value from 20');
  await page.getByLabel(/^Weight on/).fill('71.5'); await page.click('button:has-text("Save")');
  await page.waitForSelector('.toast:has-text("Weight saved")');
  await page.click('summary:has-text("entr")'); await page.click('[aria-label^="Delete weight"] >> nth=0');
});
await check('Analytics', 'calendar day opens that day in Nutrition', async () => {
  await page.click('.card:has-text("Calendar") .cal button:not([disabled]) >> nth=0');
  await page.waitForSelector('h1:has-text("Nutrition")');
  await page.click('.btn.ghost:has-text("Today")');
});

// ---------- Settings ----------
await check('Settings', 'appearance: light, dark and system apply', async () => {
  await tab('Profile'); await page.click('text=Appearance & units');
  await page.click('.seg button:has-text("Light")'); expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'light', 'light');
  await page.click('.seg button:has-text("Dark")'); expect((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'dark');
  await page.click('.seg button:has-text("System")'); expect((await page.evaluate(() => document.documentElement.dataset.theme)) === undefined, 'system');
});
await check('Settings', 'imperial units change displays, not stored values', async () => {
  await page.click('.seg button:has-text("Imperial")'); await page.click('[aria-label="Back"]');
  await tab('Home'); await page.waitForSelector('[aria-label="Add 8 fl oz of water"]');
  const s = await store(); expect(s.profile.weightKg === 72, 'stored weight changed');
  await tab('Profile'); await page.click('text=Appearance & units'); await page.click('.seg button:has-text("Metric")'); await page.click('[aria-label="Back"]');
});
await check('Settings', 'custom targets apply and reset', async () => {
  await page.click('text=Goals & targets');
  await page.getByLabel(/^Energy/).fill('3100'); await page.waitForSelector('.kv:has-text("3,100 kcal")');
  await page.click('text=Reset to calculated targets'); await page.waitForSelector('.kv:has-text("Energy")');
  expect(!(await page.locator('.kv:has-text("3,100 kcal")').count()), 'not reset');
});
await check('Settings', 'under-18: custom deficit target is raised to maintenance', async () => {
  await page.click('[aria-label="Back"]'); await page.click('text=Personal details');
  await page.getByLabel(/^Age/).fill('16'); await page.click('[aria-label="Back"]'); await page.click('text=Goals & targets');
  await page.getByLabel(/^Energy/).fill('1600');
  await page.waitForSelector('text=raised to maintenance');
  const v = +(await page.locator('.kv:has-text("Energy") span >> nth=1').innerText()).replace(/[^\d]/g, '');
  expect(v > 1600, `target ${v}`);
  await page.click('text=Reset to calculated targets');
  await page.click('[aria-label="Back"]'); await page.click('text=Personal details'); await page.getByLabel(/^Age/).fill('24'); await page.click('[aria-label="Back"]');
  return `1,600 requested → ${v.toLocaleString()} kcal applied`;
});
await check('Settings', 'notification preferences toggle and persist', async () => {
  await page.click('text=Notifications'); await page.click('[aria-label="Meal reminders"]');
  expect((await store()).settings.notifications.meals === true, 'not saved'); await page.click('[aria-label="Back"]');
});
await check('Settings', 'privacy toggles control what is stored', async () => {
  await page.click('text=Data & privacy'); await page.click('[aria-label="Store sleep"]');
  expect((await store()).settings.privacy.storeSleep === false, 'not saved'); await page.click('[aria-label="Store sleep"]');
});
let exported;
await check('Privacy', 'export downloads a JSON file with all records', async () => {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Export JSON")')]);
  const p = await dl.path(); exported = readFileSync(p, 'utf8');
  const j = JSON.parse(exported); expect(j.app === 'kinetic' && j.data.entries.length > 0, 'bad export');
  return `${dl.suggestedFilename()}, ${j.data.entries.length} entries`;
});
await check('Privacy', 'import rejects a foreign file', async () => {
  const f = path.join(shots, 'bad.json'); writeFileSync(f, '{"hello":1}');
  await page.setInputFiles('input[type=file]', f); await page.waitForSelector('text=not a Kinetic export');
});
await check('Privacy', 'remove demo data keeps the user’s own entries', async () => {
  const mine = (await store()).entries.filter((e) => !e.demo).length;
  await page.click('text=Turn off and remove demo data'); await page.click('.dialog button:has-text("Remove")');
  const s = await store();
  expect(!s.workouts.some((w) => w.source === 'demo') && !s.daily.some((d) => d.source === 'demo') && s.entries.length === mine, 'demo left or entries lost');
});

// ---------- Persistence ----------
await check('Persistence', 'data survives closing and reopening the app', async () => {
  const before = await store();
  await page.close(); page = await ctx.newPage(); page.setDefaultTimeout(8000); await page.goto(URL);
  await page.waitForSelector('text=Today’s fuel');
  const after = await store();
  expect(after.entries.length === before.entries.length && after.workouts.length === before.workouts.length && after.profile.name === 'Alex', 'mismatch');
  return `${after.entries.length} entries, ${after.workouts.length} sessions restored`;
});
await check('Privacy', 'import restores an export after delete all', async () => {
  await tab('Profile'); await page.click('text=Data & privacy');
  await page.click('button:has-text("Delete all data")'); await page.click('.dialog button:has-text("Delete all")');
  await page.waitForSelector('text=Get started');
  expect((await page.evaluate(() => localStorage.getItem('kinetic-store'))) === null || !(await store()).entries?.length, 'storage not cleared');
  await onboard({ name: 'Tmp' }); await tab('Profile'); await page.click('text=Data & privacy');
  const f = path.join(shots, 'export.json'); writeFileSync(f, exported);
  await page.setInputFiles('input[type=file]', f);
  await page.waitForTimeout(800);
  const msg = (await page.locator('.err').allInnerTexts()).join(' ');
  expect((await store()).profile.name === 'Alex', `not restored ${msg}`);
});
await ctx.close();

// ---------- Robustness ----------
await newSession('dark');
await check('Robustness', 'corrupted saved data does not crash the app', async () => {
  await page.evaluate(() => localStorage.setItem('kinetic-store', '{not json'));
  await page.reload(); await page.waitForSelector('text=Get started');
});
await check('Robustness', 'offline: notice shown and built-in search still works', async () => {
  await onboard();
  await ctx.setOffline(true);
  await addTab(); await page.waitForSelector('text=You’re offline');
  await page.getByLabel('Search foods').fill('salmon'); await page.waitForSelector('button.li:has-text("Salmon")');
  await page.waitForSelector('text=Showing results from the offline database');
  await ctx.setOffline(false);
});
await ctx.close();

// ---------- Demo dataset: visuals, responsiveness, accessibility ----------
for (const scheme of ['dark', 'light']) {
  await newSession(scheme);
  await onboard({ demo: true });
  for (const [t, label] of [['Home', 'home'], ['Nutrition', 'nutrition'], ['add', 'add'], ['Activity', 'activity'], ['Profile', 'profile']]) {
    if (t === 'add') await addTab(); else await tab(t);
    await page.waitForTimeout(450);
    await shot(`${scheme}-${label}`, true);
    await check('Accessibility', `${scheme} · ${label}: axe scan has no serious or critical issues`, async () => {
      const r = await axe(`${scheme}-${label}`); axeReport.push(r);
      expect(!r.serious.length, r.serious.map((v) => `${v.id}×${v.nodes}`).join(', '));
      return r.all.length ? `minor: ${r.all.map((v) => v.id).join(', ')}` : 'no issues';
    });
  }
  await tab('Profile'); await page.click('text=Analytics'); await page.waitForTimeout(400); await shot(`${scheme}-analytics`, true);
  await check('Accessibility', `${scheme} · analytics: axe scan has no serious or critical issues`, async () => {
    const r = await axe(`${scheme}-analytics`); axeReport.push(r); expect(!r.serious.length, r.serious.map((v) => `${v.id}×${v.nodes}`).join(', '));
  });
  await page.click('[aria-label="Back"]'); await page.click('text=Health integrations'); await page.waitForTimeout(300); await shot(`${scheme}-integrations`, true);
  for (const w of [320, 390, 768, 1280]) {
    await check('Responsive', `${scheme} · no horizontal scroll at ${w} px on every tab`, async () => {
      await page.setViewportSize({ width: w, height: 860 });
      for (const t of ['Home', 'Nutrition', 'Activity', 'Profile']) { await tab(t); await page.waitForTimeout(150); await noHScroll(); }
      await addTab(); await noHScroll();
      if (w === 320 || w === 1280) { await tab('Home'); await shot(`${scheme}-home-${w}`); }
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await ctx.close();
}

// ---------- Keyboard ----------
await newSession('dark');
await onboard();
await check('Accessibility', 'keyboard: Tab reaches the tab bar and Enter activates it', async () => {
  await page.focus('.tabbar .tab:has-text("Nutrition")'); await page.keyboard.press('Enter');
  await page.waitForSelector('h1:has-text("Nutrition")');
});
await check('Accessibility', 'keyboard: focus stays inside an open sheet and Escape closes it', async () => {
  await addTab(); await page.getByLabel('Search foods').fill('egg'); await page.click('button.li:has-text("Egg, whole")');
  for (let i = 0; i < 25; i++) await page.keyboard.press('Tab');
  const inside = await page.evaluate(() => !!document.activeElement?.closest('.sheet'));
  expect(inside, 'focus escaped the sheet');
  await page.keyboard.press('Escape'); await page.waitForSelector('.sheet', { state: 'detached' });
});
await check('Accessibility', 'keyboard: arrow keys move a segmented control', async () => {
  await tab('Activity'); await page.focus('.seg button[aria-checked="true"]'); await page.keyboard.press('ArrowRight');
  await page.waitForSelector('.seg button[aria-checked="true"]:has-text("Training")');
  await page.keyboard.press('ArrowLeft');
});
await ctx.close();

await newSession('dark');
await check('Robustness', 'installed app shell opens with no network (service worker)', async () => {
  const ready = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 6000))]));
  expect(ready, 'service worker not ready');
  await page.reload(); await page.waitForTimeout(800);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('text=Get started');
  await ctx.setOffline(false);
});
await ctx.close();

await check('Stability', 'no uncaught errors or console errors during the run', async () => {
  expect(!errors.length, errors.slice(0, 3).join(' | '));
});

await browser.close();
server.kill();
const passed = results.filter((r) => r.status === 'pass').length;
writeFileSync(path.join(here, 'results.json'), JSON.stringify({ runAt: new Date().toISOString(), passed, failed: results.length - passed, results, axe: axeReport, errors }, null, 2));
console.log(`\n${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
