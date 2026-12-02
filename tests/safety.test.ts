import { beforeEach, describe, expect, it } from 'vitest';
import { computeTargets, bmrMifflin, ACTIVITY_FACTORS } from '../src/lib/energy';
import { useStore, defaultProfile } from '../src/store/useStore';
import { summarizeDay } from '../src/store/selectors';
import { buildInsights } from '../src/lib/insights';
import { addDays, todayKey } from '../src/lib/dates';
import { FOODS } from '../src/data/foods';

const teen = { ...defaultProfile(), age: 16, heightCm: 170, weightKg: 60, sex: 'female' as const };

describe('under-18 safeguards', () => {
  it('raises a custom energy target below maintenance to maintenance', () => {
    const maint = Math.round(bmrMifflin(teen)! * ACTIVITY_FACTORS[teen.activityLevel]);
    const t = computeTargets({ ...teen, athleteMode: false, targetOverrides: { kcal: 1500 } }, 'rest', 0);
    expect(t.kcal).toBeGreaterThanOrEqual(maint);
    expect(t.notes.join(' ')).toMatch(/under 18/i);
  });

  it('keeps a floor even without height/weight', () => {
    const t = computeTargets({ ...defaultProfile(), age: 15, targetOverrides: { kcal: 1200 } }, 'rest', 0);
    expect(t.kcal).toBeGreaterThanOrEqual(2000);
  });

  it('adult overrides are respected', () => {
    const t = computeTargets({ ...teen, age: 30, targetOverrides: { kcal: 1500 } }, 'rest', 0);
    expect(t.kcal).toBe(1500);
  });

  it('the store resets a weight-loss goal when age is under 18', () => {
    useStore.getState().resetAll();
    useStore.getState().updateProfile({ goal: 'lose', age: 30 });
    expect(useStore.getState().profile.goal).toBe('lose');
    useStore.getState().updateProfile({ age: 17 });
    expect(useStore.getState().profile.goal).toBe('performance');
    useStore.getState().completeOnboarding({ age: 16, goal: 'lose' }, false);
    expect(useStore.getState().profile.goal).toBe('performance');
  });
});

describe('demo data hygiene', () => {
  beforeEach(() => { localStorage.clear(); useStore.getState().resetAll(); });

  it('demo weigh-ins are flagged, never overwrite real ones, and are removed with demo data', () => {
    const today = todayKey();
    useStore.getState().addWeight(today, 80);
    useStore.getState().completeOnboarding({ age: 25, heightCm: 180, weightKg: 75 }, true);
    const ws = useStore.getState().weights;
    expect(ws.find((w) => w.date === today)).toEqual({ date: today, kg: 80 });
    expect(ws.filter((w) => w.demo).length).toBe(8);
    useStore.getState().clearDemoData();
    expect(useStore.getState().weights).toEqual([{ date: today, kg: 80 }]);
  });

  it('every demo record carries a simulated marker', () => {
    useStore.getState().completeOnboarding({ age: 25, heightCm: 180, weightKg: 75 }, true);
    const s = useStore.getState();
    expect(s.workouts.every((w) => w.source === 'demo' && w.simulates)).toBe(true);
    expect(s.daily.every((d) => d.source === 'demo' && d.simulates)).toBe(true);
    expect(s.entries.every((e) => e.demo)).toBe(true);
    expect(s.water.every((w) => w.demo)).toBe(true);
  });

  it('rejects impossible body weights', () => {
    expect(() => useStore.getState().addWeight(todayKey(), 5)).toThrow();
    expect(() => useStore.getState().addWeight(todayKey(), NaN)).toThrow();
  });

  it('delete all removes the stored copy', () => {
    useStore.getState().addWater(todayKey(), 300);
    expect(localStorage.getItem('kinetic-store')).toContain('300');
    useStore.getState().resetAll();
    const raw = localStorage.getItem('kinetic-store');
    expect(raw === null || !raw.includes('"ml":300')).toBe(true);
  });
});

describe('insights', () => {
  beforeEach(() => { localStorage.clear(); useStore.getState().resetAll(); });

  it('ignore the in-progress current day when averaging', () => {
    const today = todayKey();
    const oats = FOODS[0];
    const st = useStore.getState();
    st.updateProfile({ age: 25, heightCm: 180, weightKg: 75 });
    // three complete days with plenty of protein, today almost empty
    for (let i = 1; i <= 3; i++) st.addEntries(addDays(today, -i), 'lunch', [{ food: FOODS.find((f) => f.name.startsWith('Whey'))!, servingLabel: 'g', servingGrams: 1, quantity: 200 }]);
    st.addEntries(today, 'breakfast', [{ food: oats, servingLabel: 'g', servingGrams: 1, quantity: 10 }]);
    const s = useStore.getState();
    const week = Array.from({ length: 7 }, (_, i) => summarizeDay(s, addDays(today, i - 6)));
    const ins = buildInsights(summarizeDay(s, today), week, s.profile, true);
    expect(ins.find((i) => i.id === 'protein')?.tone).toBe('positive');
  });
});
