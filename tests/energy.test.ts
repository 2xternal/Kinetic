import { describe, expect, it } from 'vitest';
import { bmrMifflin, computeDayEnergy, computeTargets, estimateWorkoutKcal, mergeDailyMetrics } from '../src/lib/energy';
import { defaultProfile } from '../src/store/useStore';
import type { Workout } from '../src/types';

const p = { ...defaultProfile(), age: 25, heightCm: 180, weightKg: 75, sex: 'male' as const };

describe('energy expenditure', () => {
  it('Mifflin-St Jeor matches the published formula', () => {
    expect(bmrMifflin(p)).toBe(10 * 75 + 6.25 * 180 - 5 * 25 + 5);
    expect(bmrMifflin({ ...p, sex: 'female' })).toBe(10 * 75 + 6.25 * 180 - 5 * 25 - 161);
    expect(bmrMifflin({ ...p, weightKg: undefined })).toBeNull();
  });

  it('estimates net workout energy from METs', () => {
    expect(estimateWorkoutKcal('run', 'moderate', 60, 70)).toBe(Math.round(8.8 * 70));
    expect(estimateWorkoutKcal('swim', 'easy', 0, 70)).toBe(0);
  });

  it('uses the highest-priority source per metric and never sums sources', () => {
    const m = mergeDailyMetrics([
      { date: 'd', source: 'apple_health', steps: 9000, restingKcal: 1800 },
      { date: 'd', source: 'garmin', steps: 10000 },
    ]);
    expect(m.steps).toEqual({ value: 10000, source: 'garmin' });
    expect(m.restingKcal).toEqual({ value: 1800, source: 'apple_health' });
  });

  it('does not double count a device’s workouts inside its active energy', () => {
    const w = (source: Workout['source'], kcal: number): Workout => ({ id: source, date: 'd', start: '2026-01-01T07:00:00Z', durationMin: 60, type: 'run', intensity: 'moderate', kcal, source });
    const e = computeDayEnergy({
      intake: 3000,
      metrics: [{ date: 'd', source: 'garmin', restingKcal: 1700, activeKcal: 900 }],
      workouts: [w('garmin', 600), w('manual', 300)],
      bmr: 1750,
    });
    expect(e.resting).toBe(1700);
    expect(e.active).toBe(900 + 300);
    expect(e.total).toBe(2900);
    expect(e.balance).toBe(100);
  });

  it('falls back to the BMR estimate when no resting data exists', () => {
    const e = computeDayEnergy({ intake: 0, metrics: [], workouts: [], bmr: 1800 });
    expect(e.restingSource).toBe('estimate');
    expect(e.total).toBe(1800);
  });
});

describe('targets', () => {
  it('raises energy on training days in athlete mode', () => {
    const t = computeTargets(p, 'training', 60);
    const r = computeTargets(p, 'rest', 0);
    expect(t.kcal).toBeGreaterThan(r.kcal);
    expect(t.carbs).toBeGreaterThan(r.carbs);
    expect(t.waterMl).toBeGreaterThan(r.waterMl);
  });

  it('never applies a deficit for users under 18', () => {
    const teen = { ...p, age: 16, goal: 'lose' as const, athleteMode: false };
    const maintain = computeTargets({ ...teen, goal: 'maintain' }, 'rest', 0);
    const lose = computeTargets(teen, 'rest', 0);
    expect(lose.kcal).toBe(maintain.kcal);
    expect(lose.notes.join(' ')).toMatch(/Under 18/);
  });

  it('floors adult deficits at 1.2 × BMR', () => {
    const t = computeTargets({ ...p, goal: 'lose', activityLevel: 'sedentary', athleteMode: false }, 'rest', 0);
    expect(t.kcal).toBeGreaterThanOrEqual(Math.round(bmrMifflin(p)! * 1.2));
  });

  it('respects user overrides and recomputes carbs from remaining energy', () => {
    const t = computeTargets({ ...p, targetOverrides: { kcal: 3000, protein: 150, fat: 80 } }, 'rest', 0);
    expect(t.kcal).toBe(3000);
    expect(t.carbs).toBe(Math.round((3000 - 600 - 720) / 4));
  });

  it('uses defaults when body data is missing', () => {
    const t = computeTargets(defaultProfile(), 'rest', 0);
    expect(t.basis).toBe('default');
    expect(t.kcal).toBeGreaterThan(0);
  });
});
