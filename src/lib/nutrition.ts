import type { FoodEntry, LoggedItem, Nutrients, Food, MealType } from '../types';

export const NUTRIENT_KEYS: (keyof Nutrients)[] = [
  'kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'satFat', 'sodium', 'potassium', 'calcium', 'iron', 'vitC',
];

export const MICROS: { key: keyof Nutrients; label: string; unit: string; dv?: number }[] = [
  { key: 'fiber', label: 'Fiber', unit: 'g', dv: 28 },
  { key: 'sugar', label: 'Sugars', unit: 'g' },
  { key: 'satFat', label: 'Saturated fat', unit: 'g', dv: 20 },
  { key: 'sodium', label: 'Sodium', unit: 'mg', dv: 2300 },
  { key: 'potassium', label: 'Potassium', unit: 'mg', dv: 4700 },
  { key: 'calcium', label: 'Calcium', unit: 'mg', dv: 1300 },
  { key: 'iron', label: 'Iron', unit: 'mg', dv: 18 },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', dv: 90 },
];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
  pre_workout: 'Pre-workout',
  post_workout: 'Post-workout',
};

export const emptyNutrients = (): Nutrients => ({ kcal: 0, protein: 0, carbs: 0, fat: 0 });

/** Scale per-100 g values to an amount in grams. Optional nutrients stay undefined when unknown. */
export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  const out: Nutrients = emptyNutrients();
  for (const k of NUTRIENT_KEYS) {
    const v = per100[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v * f;
  }
  return out;
}

export const itemGrams = (i: Pick<LoggedItem, 'servingGrams' | 'quantity'>) => i.servingGrams * i.quantity;

export const itemNutrients = (i: LoggedItem): Nutrients => scaleNutrients(i.food.per100, itemGrams(i));

export function sumNutrients(list: Nutrients[]): Nutrients {
  const out = emptyNutrients();
  for (const n of list) {
    for (const k of NUTRIENT_KEYS) {
      const v = n[k];
      if (typeof v === 'number') out[k] = (out[k] ?? 0) + v;
    }
  }
  return out;
}

export const totalsFor = (entries: LoggedItem[]) => sumNutrients(entries.map(itemNutrients));

/** Atwater factors (4/4/9) — used to sanity-check user input and macro energy split. */
export const atwaterKcal = (n: Pick<Nutrients, 'protein' | 'carbs' | 'fat'>) => n.protein * 4 + n.carbs * 4 + n.fat * 9;

export function macroSplit(n: Nutrients): { protein: number; carbs: number; fat: number } {
  const p = n.protein * 4, c = n.carbs * 4, f = n.fat * 9;
  const t = p + c + f;
  if (t <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: p / t, carbs: c / t, fat: f / t };
}

/** Convert a user-entered label (per serving) into per-100 g values. */
export function perServingToPer100(perServing: Nutrients, servingGrams: number): Nutrients {
  if (!(servingGrams > 0)) throw new Error('Serving size must be greater than 0 g');
  return scaleNutrients(perServing, 10000 / servingGrams);
}

/** Build a recipe as a single food: per-100 g from the summed items, one serving = total / portions. */
export function recipeToFood(name: string, items: LoggedItem[], portions: number, id: string): Food {
  if (!items.length) throw new Error('Add at least one ingredient');
  if (!(portions >= 1)) throw new Error('Portions must be at least 1');
  const totalG = items.reduce((s, i) => s + itemGrams(i), 0);
  if (totalG <= 0) throw new Error('Ingredients must have a weight');
  const totals = totalsFor(items);
  return {
    id,
    name,
    source: 'recipe',
    per100: scaleNutrients(totals, (100 / totalG) * 100),
    servings: [
      { label: '1 portion', grams: round(totalG / portions, 1) },
      { label: 'g', grams: 1 },
    ],
  };
}

export function round(v: number, dp = 0): number {
  const m = 10 ** dp;
  return Math.round(v * m) / m;
}

export function entriesByMeal(entries: FoodEntry[]): Record<MealType, FoodEntry[]> {
  const out = { breakfast: [], lunch: [], dinner: [], snack: [], pre_workout: [], post_workout: [] } as Record<MealType, FoodEntry[]>;
  for (const e of entries) out[e.meal].push(e);
  return out;
}

/** Validate nutrient values entered by a user. Returns an error message or null. */
export function validateNutrients(n: Nutrients): string | null {
  for (const k of NUTRIENT_KEYS) {
    const v = n[k];
    if (v === undefined) continue;
    if (!Number.isFinite(v) || v < 0) return `${k} must be a number of 0 or more`;
  }
  if (n.protein + n.carbs + n.fat > 100.5 && n.kcal < 0) return 'Invalid macros';
  const est = atwaterKcal(n);
  if (n.kcal > 0 && est > 0 && (est > n.kcal * 1.6 + 20 || est < n.kcal * 0.4 - 20)) {
    return `Calories (${round(n.kcal)}) don't match the macros (about ${round(est)} kcal). Please check the label.`;
  }
  return null;
}

export function defaultMealForTime(d = new Date()): MealType {
  const h = d.getHours();
  if (h < 10) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 17) return 'snack';
  if (h < 22) return 'dinner';
  return 'snack';
}
