import { describe, expect, it } from 'vitest';
import { scaleNutrients, itemNutrients, totalsFor, perServingToPer100, recipeToFood, macroSplit, validateNutrients } from '../src/lib/nutrition';
import { FOODS, searchFoods } from '../src/data/foods';
import type { LoggedItem } from '../src/types';

const banana = FOODS.find((f) => f.name === 'Banana')!;
const rice = FOODS.find((f) => f.name === 'White rice, cooked')!;

describe('nutrition calculations', () => {
  it('scales per-100 g values linearly', () => {
    const n = scaleNutrients(banana.per100, 118);
    expect(n.kcal).toBeCloseTo(105.02, 2);
    expect(n.carbs).toBeCloseTo(26.9, 1);
  });

  it('recalculates when serving or quantity changes', () => {
    const item: LoggedItem = { food: rice, servingLabel: '1 cup', servingGrams: 158, quantity: 1 };
    expect(itemNutrients(item).kcal).toBeCloseTo(205.4, 1);
    expect(itemNutrients({ ...item, quantity: 1.5 }).kcal).toBeCloseTo(308.1, 1);
    expect(itemNutrients({ ...item, servingLabel: 'g', servingGrams: 1, quantity: 100 }).kcal).toBeCloseTo(130, 5);
  });

  it('keeps unknown micronutrients undefined instead of zero', () => {
    const n = scaleNutrients({ kcal: 100, protein: 1, carbs: 2, fat: 3 }, 50);
    expect(n.fiber).toBeUndefined();
    expect(n.kcal).toBe(50);
  });

  it('sums a day of entries', () => {
    const t = totalsFor([
      { food: banana, servingLabel: '1 medium', servingGrams: 118, quantity: 1 },
      { food: rice, servingLabel: '1 cup', servingGrams: 158, quantity: 2 },
    ]);
    expect(t.kcal).toBeCloseTo(105.02 + 410.8, 1);
    expect(t.protein).toBeCloseTo(1.298 + 8.532, 2);
  });

  it('converts a label per serving to per 100 g', () => {
    const per100 = perServingToPer100({ kcal: 200, protein: 10, carbs: 25, fat: 6 }, 40);
    expect(per100.kcal).toBeCloseTo(500);
    expect(per100.protein).toBeCloseTo(25);
    expect(() => perServingToPer100({ kcal: 1, protein: 0, carbs: 0, fat: 0 }, 0)).toThrow();
  });

  it('builds a recipe whose portion equals total / portions', () => {
    const items: LoggedItem[] = [
      { food: rice, servingLabel: 'g', servingGrams: 1, quantity: 300 },
      { food: banana, servingLabel: 'g', servingGrams: 1, quantity: 100 },
    ];
    const r = recipeToFood('Bowl', items, 2, 'r1');
    const portion = r.servings[0];
    expect(portion.grams).toBe(200);
    expect(scaleNutrients(r.per100, portion.grams).kcal).toBeCloseTo((390 + 89) / 2, 5);
    expect(() => recipeToFood('x', [], 1, 'r2')).toThrow();
  });

  it('computes macro energy split', () => {
    const s = macroSplit({ kcal: 0, protein: 25, carbs: 50, fat: 11.11 });
    expect(s.protein + s.carbs + s.fat).toBeCloseTo(1);
    expect(s.carbs).toBeCloseTo(0.5, 2);
  });

  it('rejects invalid nutrient input', () => {
    expect(validateNutrients({ kcal: -1, protein: 0, carbs: 0, fat: 0 })).toMatch(/kcal/);
    expect(validateNutrients({ kcal: 100, protein: 50, carbs: 50, fat: 20 })).toMatch(/don't match/);
    expect(validateNutrients({ kcal: 250, protein: 10, carbs: 30, fat: 10 })).toBeNull();
  });

  it('built-in database is internally consistent (Atwater within 25%, fibre at 2 kcal/g)', () => {
    for (const f of FOODS) {
      const fib = f.per100.fiber ?? 0;
      const est = f.per100.protein * 4 + (f.per100.carbs - fib) * 4 + fib * 2 + f.per100.fat * 9;
      if (f.per100.kcal < 20) continue;
      // fibre-rich foods carry fewer kcal than 4 kcal/g carbohydrate suggests
      expect(Math.abs(est - f.per100.kcal) / f.per100.kcal, f.name).toBeLessThan(0.25);
    }
  });

  it('search ranks prefix matches and requires every word', () => {
    expect(searchFoods(FOODS, 'banana')[0].name).toBe('Banana');
    expect(searchFoods(FOODS, 'chicken breast')[0].name).toMatch(/Chicken breast/);
    expect(searchFoods(FOODS, 'zzzz')).toHaveLength(0);
  });
});
