import { beforeEach, describe, expect, it } from 'vitest';
import {
  computeTargets, computeDayEnergy, eerYouth, bmrSchofieldYouth, restingEstimate, carbGuidance, swimPacePer100, workoutLoad,
} from '../src/lib/energy';
import { competitionPlan } from '../src/lib/guidance';
import { useStore, defaultProfile } from '../src/store/useStore';
import { summarizeDay, elapsedFraction } from '../src/store/selectors';
import { addDays, todayKey } from '../src/lib/dates';
import { FOODS } from '../src/data/foods';

const adult = { ...defaultProfile(), age: 24, heightCm: 180, weightKg: 75, sex: 'male' as const, activityLevel: 'very' as const };
const teen = { ...defaultProfile(), age: 15, heightCm: 170, weightKg: 60, sex: 'male' as const };
const banana = FOODS.find((f) => /banana/i.test(f.name))!;

describe('1.2.0 calculations', () => {
  it('macro targets add up to the energy target (the 2,852 vs 2,858 rounding issue)', () => {
    for (const p of [adult, { ...adult, weightKg: 62, sex: 'female' as const }, teen, { ...adult, goal: 'gain' as const }]) {
      for (const dt of ['training', 'rest', 'competition'] as const) {
        const t = computeTargets(p, dt, 90);
        expect(t.protein * 4 + t.carbs * 4 + t.fat * 9).toBe(t.macroKcal);
        expect(t.kcal).toBe(t.macroKcal);
      }
    }
  });

  it('keeps a custom energy target exactly and reports the macro energy separately', () => {
    const t = computeTargets({ ...adult, targetOverrides: { kcal: 2500 } }, 'rest', 0);
    expect(t.kcal).toBe(2500);
    expect(Math.abs(t.macroKcal - 2500)).toBeLessThanOrEqual(2);
  });

  it('uses IOM (2005) EER for under-18s, including growth', () => {
    // Boy, 15 y, 60 kg, 1.70 m, active (PA 1.26): 88.5 − 61.9·15 + 1.26·(26.7·60 + 903·1.70) + 25
    const expected = 88.5 - 61.9 * 15 + 1.26 * (26.7 * 60 + 903 * 1.7) + 25;
    expect(eerYouth(teen)).toBeCloseTo(expected, 5);
    const t = computeTargets({ ...teen, athleteMode: false }, 'rest', 0);
    expect(t.method).toBe('eer-youth');
    expect(Math.abs(t.kcal - expected)).toBeLessThanOrEqual(3);
  });

  it('uses Schofield for under-18 resting energy and Mifflin-St Jeor for adults', () => {
    expect(restingEstimate(teen)?.method).toBe('schofield');
    expect(bmrSchofieldYouth(teen)).toBeCloseTo(17.686 * 60 + 658.2, 5);
    expect(restingEstimate(adult)?.method).toBe('mifflin');
  });

  it('never drops an under-18 rest day below estimated needs in athlete mode', () => {
    const t = computeTargets({ ...teen, athleteMode: true }, 'rest', 0);
    expect(t.kcal).toBeGreaterThanOrEqual(t.maintenance - 2);
  });

  it('reports unrecorded activity as unknown, not zero, and no balance without food', () => {
    const e = computeDayEnergy({ intake: 0, metrics: [], workouts: [], bmr: 1840 });
    expect(e.active).toBeNull();
    expect(e.balance).toBeNull();
    expect(e.total).toBe(1840);
  });

  it('pro-rates estimated resting energy for today and keeps the full-day estimate', () => {
    const e = computeDayEnergy({ intake: 800, metrics: [], workouts: [], bmr: 1800, elapsed: 0.5 });
    expect(e.resting).toBe(900);
    expect(e.restingFullDay).toBe(1800);
    expect(e.projected).toBe(1800);
    expect(e.balance).toBe(-100);
    expect(elapsedFraction(addDays(todayKey(), -1))).toBe(1);
    expect(elapsedFraction(addDays(todayKey(), 1))).toBe(0);
  });

  it('computes swim pace and session-RPE load', () => {
    expect(swimPacePer100(2, 40)).toBe(120); // 2 km in 40 min = 2:00 /100 m
    expect(swimPacePer100(undefined, 40)).toBeUndefined();
    expect(workoutLoad({ durationMin: 60, intensity: 'easy', rpe: 8 })).toBe(480);
    expect(workoutLoad({ durationMin: 60, intensity: 'hard' })).toBe(420);
  });

  it('gives ACSM carbohydrate ranges by training volume', () => {
    expect(carbGuidance(0)).toMatchObject({ min: 3, max: 5 });
    expect(carbGuidance(60)).toMatchObject({ min: 5, max: 7 });
    expect(carbGuidance(120)).toMatchObject({ min: 6, max: 10 });
    expect(carbGuidance(300)).toMatchObject({ min: 8, max: 12 });
  });

  it('scales the competition plan to body weight and start time', () => {
    const plan = competitionPlan(60, '10:00');
    expect(plan.find((s) => s.when === '07:00')?.what).toMatch(/60–180 g/);
    expect(plan.find((s) => s.when === '06:00')?.what).toMatch(/300–420 ml/);
  });
});

describe('1.2.0 store', () => {
  beforeEach(() => { localStorage.clear(); useStore.getState().resetAll(); useStore.getState().updateProfile(adult); });
  const today = todayKey();

  it('planned sessions mark a training day and raise targets without counting as burned', () => {
    const before = summarizeDay(useStore.getState(), today);
    expect(before.dayType).toBe('rest');
    useStore.getState().addPlanned({ date: today, time: '23:59', type: 'swim', durationMin: 90, intensity: 'hard' });
    const after = summarizeDay(useStore.getState(), today);
    expect(after.dayType).toBe('training');
    expect(after.targets.carbs).toBeGreaterThan(before.targets.carbs);
    expect(after.targets.waterMl).toBeGreaterThan(before.targets.waterMl);
    expect(after.energy.active).toBeNull();
  });

  it('completing a plan links the workout and the plan stops counting', () => {
    const plan = useStore.getState().addPlanned({ date: today, time: '06:00', type: 'run', durationMin: 45, intensity: 'easy' });
    const start = new Date(); start.setHours(6, 0, 0, 0);
    useStore.getState().addWorkout({ date: today, start: start.toISOString(), durationMin: 45, type: 'run', intensity: 'easy', kcal: 400, plannedId: plan.id });
    const d = summarizeDay(useStore.getState(), today);
    expect(d.planned[0].doneWorkoutId).toBe(d.workouts[0].id);
    expect(d.plannedMin).toBe(0);
    expect(d.trainingMin).toBe(45);
  });

  it('marks competition dates as competition days', () => {
    const date = addDays(today, 3);
    const c = useStore.getState().saveCompetition({ name: 'Regionals', date });
    expect(c.checklist.length).toBeGreaterThan(3);
    expect(summarizeDay(useStore.getState(), date).dayType).toBe('competition');
    useStore.getState().toggleChecklistItem(c.id, c.checklist[0].id);
    expect(useStore.getState().competitions[0].checklist[0].done).toBe(true);
  });

  it('ignores an identical food added twice within moments (double tap)', () => {
    const item = { food: banana, servingLabel: banana.servings[0].label, servingGrams: banana.servings[0].grams, quantity: 1 };
    useStore.getState().addEntries(today, 'snack', [item]);
    useStore.getState().addEntries(today, 'snack', [item]);
    expect(useStore.getState().entries).toHaveLength(1);
  });

  it('moves an entry to another day', () => {
    const item = { food: banana, servingLabel: banana.servings[0].label, servingGrams: banana.servings[0].grams, quantity: 1 };
    useStore.getState().addEntries(today, 'snack', [item]);
    const id = useStore.getState().entries[0].id;
    useStore.getState().updateEntry(id, { date: addDays(today, -1) });
    expect(summarizeDay(useStore.getState(), today).entries).toHaveLength(0);
    expect(summarizeDay(useStore.getState(), addDays(today, -1)).entries).toHaveLength(1);
  });

  it('rejects an import with malformed dates and keeps existing data', () => {
    useStore.getState().addWater(today, 500);
    const bad = JSON.stringify({ app: 'kinetic', version: 1, data: { water: [{ id: 'x', date: '2026/01/01', ml: 100 }] } });
    expect(() => useStore.getState().importData(bad)).toThrow(/Invalid records/);
    expect(useStore.getState().water).toHaveLength(1);
  });

  it('round-trips 1.2 data (plans, competitions, settings) through export and import', () => {
    useStore.getState().addPlanned({ date: today, type: 'swim', durationMin: 60, intensity: 'moderate' });
    useStore.getState().saveCompetition({ name: 'Meet', date: addDays(today, 5) });
    useStore.getState().updateSettings({ hideCalories: true });
    const json = useStore.getState().exportData();
    useStore.getState().resetAll();
    useStore.getState().importData(json);
    const s = useStore.getState();
    expect(s.planned).toHaveLength(1);
    expect(s.competitions).toHaveLength(1);
    expect(s.settings.hideCalories).toBe(true);
    expect(s.settings.dashboard.length).toBe(10);
  });

  it('migrates a v1.1 stored state without losing data', async () => {
    const v1 = { state: { onboarded: true, profile: adult, settings: { theme: 'dark', notifications: { meals: false, hydration: false, sync: true, weekly: true }, privacy: { storeHeartRate: true, storeSleep: true }, demoMode: false, sourcePriority: ['manual', 'garmin', 'apple_health', 'demo'] },
      entries: [], water: [{ id: 'w1', date: today, ml: 750, createdAt: 1 }], workouts: [], daily: [], weights: [], dayTypes: {}, customFoods: [], favorites: [], savedMeals: [] }, version: 1 };
    localStorage.setItem('kinetic-store', JSON.stringify(v1));
    await useStore.persist.rehydrate();
    const s = useStore.getState();
    expect(s.water).toHaveLength(1);
    expect(s.settings.theme).toBe('dark');
    expect(s.settings.dashboard).toHaveLength(10);
    expect(s.planned).toEqual([]);
  });
});
