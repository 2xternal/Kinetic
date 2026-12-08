/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// Fills the service worker's precache list with the hashed build assets and a build id,
// so each deploy gets a fresh cache and old caches are removed on activation.
function swPrecache(): Plugin {
  return {
    name: 'kinetic-sw-precache',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const assets = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).map((f) => './' + f);
      const src = readFileSync('public/sw.js', 'utf8')
        .replace('...__ASSETS__', assets.map((a) => JSON.stringify(a)).join(', '))
        .replace('__BUILD_ID__', Date.now().toString(36));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  plugins: [react(), swPrecache()],
  base: './',
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
});
