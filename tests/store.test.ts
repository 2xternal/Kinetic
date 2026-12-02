import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../src/store/useStore';
import { summarizeDay } from '../src/store/selectors';
import { FOODS } from '../src/data/foods';
import { mapOffProduct, isValidBarcode } from '../src/services/openFoodFacts';

const oats = FOODS.find((f) => f.name.startsWith('Oats'))!;
const D = '2026-03-02';

describe('store', () => {
  beforeEach(() => { localStorage.clear(); useStore.getState().resetAll(); });

  it('creates, edits, duplicates and deletes food entries and the day summary follows', () => {
    const s = useStore.getState();
    s.addEntries(D, 'breakfast', [{ food: oats, servingLabel: '½ cup', servingGrams: 40, quantity: 1 }]);
    let day = summarizeDay(useStore.getState(), D);
    expect(day.totals.kcal).toBeCloseTo(151.6, 1);
    const id = day.entries[0].id;
    useStore.getState().updateEntry(id, { quantity: 2 });
    day = summarizeDay(useStore.getState(), D);
    expect(day.totals.kcal).toBeCloseTo(303.2, 1);
    useStore.getState().duplicateEntry(id);
    expect(summarizeDay(useStore.getState(), D).entries).toHaveLength(2);
    useStore.getState().deleteEntry(id);
    expect(summarizeDay(useStore.getState(), D).entries).toHaveLength(1);
  });

  it('persists to storage and restores after reload', async () => {
    useStore.getState().addWater(D, 500);
    const raw = localStorage.getItem('kinetic-store');
    expect(raw).toContain('"ml":500');
    useStore.setState({ water: [] }); // simulate a fresh session with empty memory
    localStorage.setItem('kinetic-store', raw!);
    await useStore.persist.rehydrate();
    expect(useStore.getState().water).toHaveLength(1);
  });

  it('blocks a manual workout that duplicates an existing session', () => {
    const w = { date: D, start: '2026-03-02T07:00:00.000Z', durationMin: 60, type: 'run' as const, intensity: 'easy' as const, kcal: 400 };
    useStore.getState().addWorkout(w);
    const r = useStore.getState().addWorkout({ ...w, start: '2026-03-02T07:05:00.000Z' });
    expect(r.skippedDuplicates).toBe(1);
    expect(useStore.getState().workouts).toHaveLength(1);
  });

  it('demo data can be removed without touching real entries', () => {
    useStore.getState().addEntries(D, 'lunch', [{ food: oats, servingLabel: 'g', servingGrams: 1, quantity: 50 }]);
    useStore.getState().completeOnboarding({ age: 22, heightCm: 175, weightKg: 68 }, true);
    expect(useStore.getState().workouts.length).toBeGreaterThan(0);
    useStore.getState().clearDemoData();
    const s = useStore.getState();
    expect(s.workouts).toHaveLength(0);
    expect(s.daily).toHaveLength(0);
    expect(s.entries).toHaveLength(1);
    expect(s.connections.garmin.status).toBe('disconnected');
  });

  it('export → import round-trips and rejects foreign files', () => {
    useStore.getState().addWater(D, 250);
    const json = useStore.getState().exportData();
    useStore.getState().resetAll();
    useStore.getState().importData(json);
    expect(useStore.getState().water).toHaveLength(1);
    expect(() => useStore.getState().importData('{"foo":1}')).toThrow();
  });

  it('real connect fails clearly when the integration is unavailable', async () => {
    await expect(useStore.getState().connect('apple_health', ['steps'])).rejects.toThrow(/HealthKit/);
    expect(useStore.getState().connections.apple_health.status).toBe('error');
  });
});

describe('Open Food Facts mapping', () => {
  it('maps nutriments and converts kJ and salt', () => {
    const f = mapOffProduct({ code: '123', product_name: 'Bar', brands: 'Acme, Other', serving_quantity: 40, serving_size: '40 g',
      nutriments: { energy_100g: 1674, proteins_100g: 10, carbohydrates_100g: 60, fat_100g: 15, salt_100g: 0.5 } })!;
    expect(f.per100.kcal).toBeCloseTo(400, 0);
    expect(f.per100.sodium).toBeCloseTo(200);
    expect(f.brand).toBe('Acme');
    expect(f.servings[0].grams).toBe(40);
  });
  it('rejects products without macros and validates barcodes', () => {
    expect(mapOffProduct({ product_name: 'X', nutriments: {} })).toBeNull();
    expect(isValidBarcode('3017620422003')).toBe(true);
    expect(isValidBarcode('12ab')).toBe(false);
  });
});
