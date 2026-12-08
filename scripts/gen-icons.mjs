// Renders the Kinetic app icons and iOS splash screens from the brand mark (public/icon.svg geometry).
// Run with: node scripts/gen-icons.mjs  (needs Playwright with Chromium). Output goes to public/icons and public/splash.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
mkdirSync(path.join(root, 'icons'), { recursive: true });
mkdirSync(path.join(root, 'splash'), { recursive: true });

const mark = (stroke = '#fff', accent = '#9EC2FF') => `
  <path d="M26 14 L21 50" stroke="${stroke}" stroke-width="7" stroke-linecap="round"/>
  <path d="M48 14 L30 32 L45 50" fill="none" stroke="${stroke}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M7 27 H14 M5 37 H12" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>`;
// Full-bleed square (iOS and maskable icons add their own rounding); the mark sits inside the 80% safe zone.
const square = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3C86FF"/><stop offset="1" stop-color="#1F63E6"/></linearGradient></defs>
  <rect width="64" height="64" fill="url(#g)"/><g transform="translate(${pad} ${pad}) scale(${(64 - 2 * pad) / 64})">${mark()}</g></svg>`;
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3C86FF"/><stop offset="1" stop-color="#1F63E6"/></linearGradient></defs>
  <rect width="64" height="64" rx="14" fill="url(#g)"/>${mark()}</svg>`;

const b = await chromium.launch();
const page = await b.newPage();
async function render(file, w, h, html) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden">${html}</body></html>`);
  await page.screenshot({ path: path.join(root, file), omitBackground: true });
}
for (const s of [192, 512]) await render(`icons/icon-${s}.png`, s, s, rounded);
await render('icons/icon-maskable-512.png', 512, 512, square(10));
await render('icons/apple-touch-icon.png', 180, 180, square(6));
await render('icons/favicon-32.png', 32, 32, rounded);

// iOS launch images: [cssWidth, cssHeight, pixelRatio]
const SPLASH = [[430, 932, 3], [393, 852, 3], [390, 844, 3], [428, 926, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2], [834, 1194, 2], [1024, 1366, 2]];
for (const [w, h, r] of SPLASH) {
  const W = w * r, H = h * r, icon = Math.round(Math.min(W, H) * 0.22);
  await render(`splash/splash-${W}x${H}.png`, W, H, `<div style="width:100%;height:100%;background:#090B10;display:grid;place-items:center;font-family:-apple-system,system-ui,sans-serif">
    <div style="display:grid;justify-items:center;gap:${Math.round(icon * 0.18)}px"><div style="width:${icon}px;height:${icon}px">${rounded}</div>
    <div style="color:#F2F4F8;font-weight:750;font-size:${Math.round(icon * 0.3)}px;letter-spacing:-.02em">Kinetic</div></div></div>`);
  console.log(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="./splash/splash-${W}x${H}.png" />`);
}
await b.close();
