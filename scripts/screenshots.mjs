// Captures phone-size documentation screenshots of the production build with demo data
// (fictional athlete "Alex"). Run: npm run build && node scripts/screenshots.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'docs', 'screenshots');
mkdirSync(out, { recursive: true });
const PORT = 4183;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch();

for (const scheme of ['dark', 'light']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const shot = async (n) => { await page.waitForTimeout(350); await page.screenshot({ path: path.join(out, `${scheme}-${n}.png`) }); };
  const tab = (name) => page.click(`.tabbar .tab:has-text("${name}")`);
  await page.goto(`http://localhost:${PORT}/`);
  if (scheme === 'dark') await shot('welcome');
  await page.click('text=Get started'); await page.click('button:has-text("Continue")');
  await page.getByLabel('First name').fill('Alex'); await page.getByLabel(/^Age/).fill('24'); await page.click('button:has-text("Continue")');
  await page.getByLabel(/^Height/).fill('178'); await page.getByLabel(/^Body weight/).fill('72'); await page.click('button:has-text("Continue")');
  await page.click('button.chip:has-text("Swimming")');
  for (let i = 0; i < 4; i++) await page.click('button:has-text("Continue")');
  await page.click('text=Explore with demo data'); await page.waitForSelector('text=Today’s fuel');
  await shot('home');
  await tab('Nutrition'); await shot('nutrition');
  await page.click('button[aria-label="Add food"]');
  await page.locator('input[type=search], input[placeholder*="earch"]').first().fill('oats'); await page.waitForTimeout(600); await shot('food-search');
  await tab('Activity'); await shot('activity');
  await tab('Profile'); await page.click('button.li:has-text("Performance hub")');
  await page.click('.empty button:has-text("Add competition")');
  await page.getByLabel(/^Name/).fill('Regional Championships');
  const d = await page.evaluate(() => { const x = new Date(); x.setDate(x.getDate() + 10); return x.toISOString().slice(0, 10); });
  await page.locator('.sheet input[type=date]').fill(d); await page.locator('.sheet input[type=time]').fill('09:00');
  await page.click('.sheet button[type=submit]'); await page.waitForSelector('.countdown');
  await page.waitForSelector('.toast', { state: 'detached', timeout: 10000 }).catch(() => {});
  await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll('*').forEach((e) => { if (e.scrollTop) e.scrollTop = 0; }); });
  await shot('performance');
  await page.click('[aria-label="Back"]'); await page.click('button.li:has-text("Analytics")'); await shot('analytics');
  await page.click('[aria-label="Back"]'); await shot('profile');
  await ctx.close();
}
await browser.close();
server.kill();
console.log('Screenshots written to', out);
