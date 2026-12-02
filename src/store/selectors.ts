import { useMemo } from 'react';
import { useStore, type State } from './useStore';
import { totalsFor } from '../lib/nutrition';
import { bmrMifflin, computeDayEnergy, computeTargets, mergeDailyMetrics } from '../lib/energy';
import type { DayType } from '../types';

/** Pure: everything the UI needs to describe one day. */
export function summarizeDay(s: Pick<State, 'entries' | 'workouts' | 'daily' | 'water' | 'dayTypes' | 'profile' | 'settings'>, date: string) {
  const entries = s.entries.filter((e) => e.date === date).sort((a, b) => a.createdAt - b.createdAt);
  const workouts = s.workouts.filter((w) => w.date === date).sort((a, b) => a.start.localeCompare(b.start));
  const metrics = s.daily.filter((d) => d.date === date);
  const water = s.water.filter((w) => w.date === date);
  const totals = totalsFor(entries);
  // Without full body data, estimate resting energy from reference values (70 kg, 170 cm, 30 y) so the
  // balance is never computed against zero. It is shown with an "Estimated" badge.
  const bmr = bmrMifflin(s.profile) ?? bmrMifflin({ weightKg: s.profile.weightKg ?? 70, heightCm: s.profile.heightCm ?? 170, age: s.profile.age ?? 30, sex: s.profile.sex });
  const energy = computeDayEnergy({ intake: totals.kcal, metrics, workouts, bmr, priority: s.settings.sourcePriority });
  const merged = mergeDailyMetrics(metrics, s.settings.sourcePriority);
  const dayType: DayType = s.dayTypes[date] ?? (workouts.length > 0 ? 'training' : 'rest');
  const trainingMin = workouts.reduce((a, w) => a + w.durationMin, 0);
  const targets = computeTargets(s.profile, dayType, trainingMin);
  const waterMl = water.reduce((a, w) => a + w.ml, 0);
  const hasDemo = entries.some((e) => e.demo) || workouts.some((w) => w.source === 'demo') || metrics.some((m) => m.source === 'demo');
  return { date, entries, workouts, metrics, merged, water, waterMl, totals, energy, dayType, trainingMin, targets, hasDemo };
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
  return useMemo(
    () => summarizeDay({ entries, workouts, daily, water, dayTypes, profile, settings }, date),
    [entries, workouts, daily, water, dayTypes, profile, settings, date],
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
  const key = dates.join(',');
  return useMemo(() => {
    const st = { entries, workouts, daily, water, dayTypes, profile, settings };
    return dates.map((d) => summarizeDay(st, d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, workouts, daily, water, dayTypes, profile, settings, key]);
}
