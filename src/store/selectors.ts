import { useMemo } from 'react';
import { useStore, type State } from './useStore';
import { totalsFor } from '../lib/nutrition';
import { computeDayEnergy, computeTargets, mergeDailyMetrics, restingEstimateOrReference } from '../lib/energy';
import { todayKey } from '../lib/dates';
import type { DayType } from '../types';

/**
 * Per-date index of each collection, cached by array identity. Zustand replaces an array whenever it
 * changes, so the cache invalidates itself; reading many days (Year view, calendar) becomes O(n) instead of O(days × n).
 */
const indexCache = new WeakMap<object, Map<string, unknown[]>>();
function byDate<T extends { date: string }>(list: T[], date: string): T[] {
  let idx = indexCache.get(list) as Map<string, T[]> | undefined;
  if (!idx) {
    idx = new Map();
    for (const item of list) {
      const arr = idx.get(item.date);
      if (arr) arr.push(item);
      else idx.set(item.date, [item]);
    }
    indexCache.set(list, idx as Map<string, unknown[]>);
  }
  return idx.get(date) ?? [];
}

/** Pure: everything the UI needs to describe one day. */
type DayInput = Pick<State, 'entries' | 'workouts' | 'daily' | 'water' | 'dayTypes' | 'profile' | 'settings'> & Partial<Pick<State, 'planned' | 'competitions'>>;

/** Fraction of the local day that has passed (1 for past days, 0 for future days). */
export function elapsedFraction(date: string, now = new Date()): number {
  const today = todayKey();
  if (date < today) return 1;
  if (date > today) return 0;
  return (now.getHours() * 60 + now.getMinutes()) / 1440;
}

export function summarizeDay(s: DayInput, date: string, now = new Date()) {
  const entries = [...byDate(s.entries, date)].sort((a, b) => a.createdAt - b.createdAt);
  const workouts = [...byDate(s.workouts, date)].sort((a, b) => a.start.localeCompare(b.start));
  const metrics = byDate(s.daily, date);
  const water = byDate(s.water, date);
  const totals = totalsFor(entries);
  const planned = [...byDate(s.planned ?? [], date)].sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  const competition = byDate(s.competitions ?? [], date)[0];
  // Age-appropriate resting estimate (Mifflin-St Jeor for adults, Schofield for under-18s). Without body data it falls
  // back to reference values so expenditure is never computed against zero; it is shown with an "Estimated" badge.
  const rest = restingEstimateOrReference(s.profile);
  const elapsed = elapsedFraction(date, now);
  const energy = computeDayEnergy({ intake: totals.kcal, hasIntake: entries.length > 0, metrics, workouts, bmr: rest.kcal, priority: s.settings.sourcePriority, elapsed });
  const merged = mergeDailyMetrics(metrics, s.settings.sourcePriority);
  const pending = planned.filter((p) => !p.doneWorkoutId);
  // Auto day type: competition if one is scheduled, training if any session was done or is still planned, else rest.
  const autoType: DayType = competition ? 'competition' : workouts.length > 0 || pending.length > 0 ? 'training' : 'rest';
  const dayType: DayType = s.dayTypes[date] ?? autoType;
  const trainingMin = workouts.reduce((a, w) => a + w.durationMin, 0);
  // Fueling targets account for sessions still planned today, so guidance is right before training, not after it.
  const plannedMin = pending.reduce((a, p) => a + p.durationMin, 0);
  const targets = computeTargets(s.profile, dayType, trainingMin + plannedMin);
  const waterMl = water.reduce((a, w) => a + w.ml, 0);
  const hasDemo = entries.some((e) => e.demo) || workouts.some((w) => w.source === 'demo') || metrics.some((m) => m.source === 'demo');
  return { date, entries, workouts, metrics, merged, water, waterMl, totals, energy, dayType, autoType, trainingMin, plannedMin, planned, competition, targets, restingMethod: rest.method, hasDemo };
}
export type DaySummary = ReturnType<typeof summarizeDay>;

export function useDay(date: string): DaySummary {
  const entries = useStore((s) => s.entries);
  const workouts = useStore((s) => s.workouts);
  const daily = useStore((s) => s.daily);
  const water = useStore((s) => s.water);
  const dayTypes = useStore((s) => s.dayTypes);
  const profile = useStore((s) => s.profile);
  const settings = useStore((s) => s.settings);
  const planned = useStore((s) => s.planned);
  const competitions = useStore((s) => s.competitions);
  return useMemo(
    () => summarizeDay({ entries, workouts, daily, water, dayTypes, profile, settings, planned, competitions }, date),
    [entries, workouts, daily, water, dayTypes, profile, settings, planned, competitions, date],
  );
}

export function useDays(dates: string[]): DaySummary[] {
  const entries = useStore((s) => s.entries);
  const workouts = useStore((s) => s.workouts);
  const daily = useStore((s) => s.daily);
  const water = useStore((s) => s.water);
  const dayTypes = useStore((s) => s.dayTypes);
  const profile = useStore((s) => s.profile);
  const settings = useStore((s) => s.settings);
  const planned = useStore((s) => s.planned);
  const competitions = useStore((s) => s.competitions);
  const key = dates.join(',');
  return useMemo(() => {
    const st = { entries, workouts, daily, water, dayTypes, profile, settings, planned, competitions };
    const now = new Date();
    return dates.map((d) => summarizeDay(st, d, now));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, workouts, daily, water, dayTypes, profile, settings, planned, competitions, key]);
}
