import type { HealthProvider } from './types';

/**
 * Garmin Connect adapter (Garmin Health API / Activity API, official partner program).
 *
 * Garmin's APIs are only issued to approved developers and use OAuth with a server-side consumer secret,
 * so the real flow needs a small backend:
 *   1. App opens Garmin OAuth consent → backend exchanges tokens (secret never ships in the app).
 *   2. Garmin pushes Daily, Sleep, HRV, Body Battery and Activity summaries to the backend webhook.
 *   3. App pulls normalized summaries from the backend: GET /api/garmin/summaries?from=&to=
 * Activity summaries carry `summaryId`, stored as `externalId` to prevent duplicates.
 * Set VITE_GARMIN_BACKEND_URL to enable; without it the adapter reports itself unavailable.
 */
const backend = (import.meta.env?.VITE_GARMIN_BACKEND_URL as string | undefined) ?? '';

export const garmin: HealthProvider = {
  id: 'garmin',
  isAvailable: () => !!backend,
  unavailableReason: 'Garmin Connect needs approved Garmin Health API credentials and a backend. None is configured in this build.',
  requirements: [
    'Garmin Connect Developer Program approval (Health API)',
    'OAuth consumer key and secret stored on a server, never in the app',
    'Backend URL in VITE_GARMIN_BACKEND_URL',
  ],
  async requestPermissions(keys) {
    if (!backend) throw new Error(this.unavailableReason);
    window.location.href = `${backend}/api/garmin/connect?scopes=${keys.join(',')}`;
    return keys;
  },
  async fetch(since, until) {
    if (!backend) throw new Error(this.unavailableReason);
    const res = await fetch(`${backend}/api/garmin/summaries?from=${since}&to=${until}`, { credentials: 'include' });
    if (!res.ok) throw new Error(`Garmin sync failed (HTTP ${res.status})`);
    return res.json();
  },
};
