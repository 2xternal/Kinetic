import type { DailyMetrics, DataSource, Workout } from '../types';
import { DEFAULT_PRIORITY } from './energy';

/** Demo records imitate a specific wearable, so each simulation counts as its own origin. */
export const origin = (r: { source: DataSource; simulates?: string }) => (r.source === 'demo' ? `demo:${r.simulates ?? ''}` : r.source);

const sameKind = (a: Workout, b: Workout) => a.type === b.type || a.type === 'other' || b.type === 'other';

/** Two sessions are the same activity when they share a kind and their time ranges overlap by ≥ 60 % of the shorter one. */
export function isSameSession(a: Workout, b: Workout): boolean {
  if (!sameKind(a, b)) return false;
  const aS = Date.parse(a.start), bS = Date.parse(b.start);
  if (!Number.isFinite(aS) || !Number.isFinite(bS)) return false;
  const aE = aS + a.durationMin * 60000, bE = bS + b.durationMin * 60000;
  const overlap = Math.min(aE, bE) - Math.max(aS, bS);
  const shorter = Math.min(a.durationMin, b.durationMin) * 60000;
  return shorter > 0 && overlap / shorter >= 0.6;
}

export interface MergeResult {
  workouts: Workout[];
  added: number;
  updated: number;
  skippedDuplicates: number;
}

/**
 * Merge incoming workouts into the store without creating duplicates.
 * 1. Same source + externalId → update the existing record in place.
 * 2. Overlapping session from another source → keep the higher-priority source's record.
 * 3. Otherwise → add.
 */
export function mergeWorkouts(existing: Workout[], incoming: Workout[], priority: DataSource[] = DEFAULT_PRIORITY): MergeResult {
  const list = [...existing];
  let added = 0, updated = 0, skippedDuplicates = 0;
  const rank = (s: DataSource) => { const i = priority.indexOf(s); return i < 0 ? 99 : i; };
  for (const w of incoming) {
    const exact = w.externalId ? list.findIndex((x) => origin(x) === origin(w) && x.externalId === w.externalId) : -1;
    if (exact >= 0) {
      list[exact] = { ...w, id: list[exact].id };
      updated++;
      continue;
    }
    // Manual entries have no device ID, so they are also checked against other manual entries.
    const dupIdx = list.findIndex((x) => (origin(x) !== origin(w) || !w.externalId) && isSameSession(x, w));
    if (dupIdx >= 0) {
      if (rank(w.source) < rank(list[dupIdx].source)) list[dupIdx] = { ...w, id: list[dupIdx].id };
      skippedDuplicates++;
      continue;
    }
    list.push(w);
    added++;
  }
  return { workouts: list, added, updated, skippedDuplicates };
}

/** Daily summaries are keyed by (date, source): re-syncing replaces, never adds. */
export function upsertDaily(existing: DailyMetrics[], incoming: DailyMetrics[]): DailyMetrics[] {
  const map = new Map(existing.map((m) => [`${m.date}|${origin(m)}`, m]));
  for (const m of incoming) {
    const key = `${m.date}|${origin(m)}`;
    map.set(key, { ...(map.get(key) ?? {}), ...m });
  }
  return [...map.values()];
}
