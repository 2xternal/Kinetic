import type { FoodEntry, MealType } from '../types';
import { FOODS } from '../data/foods';
import { keysBetween } from '../lib/dates';

/** Simulated food log for demo mode. Every entry is flagged `demo: true` and labeled in the UI. */
const T: [MealType, string, string, number][][] = [
  [['breakfast', 'Oats, rolled, dry', '½ cup', 2], ['breakfast', 'Banana', '1 medium', 1], ['breakfast', 'Milk, 2%', '1 cup', 1],
   ['lunch', 'Chicken breast, cooked, skinless', '1 breast', 1], ['lunch', 'White rice, cooked', '1 cup', 1.5], ['lunch', 'Broccoli, cooked', '1 cup', 1],
   ['snack', 'Greek yogurt, plain, nonfat', '1 container', 1], ['snack', 'Blueberries', '1 cup', 0.5],
   ['dinner', 'Salmon, Atlantic, cooked', '1 fillet', 1], ['dinner', 'Sweet potato, baked', '1 medium', 2], ['dinner', 'Mixed salad greens', '2 cups', 1], ['dinner', 'Olive oil', '1 tbsp', 1]],
  [['breakfast', 'Egg, whole, large', '1 large', 3], ['breakfast', 'Whole wheat bread', '1 slice', 2], ['breakfast', 'Avocado', '½ fruit', 0.5], ['breakfast', 'Orange juice', '1 cup', 1],
   ['lunch', 'Turkey breast, roasted', '3 oz', 1.5], ['lunch', 'Pasta, cooked', '1 cup', 2], ['lunch', 'Tomato, raw', '1 medium', 1],
   ['snack', 'Energy bar (oat-based)', '1 bar', 1], ['snack', 'Apple', '1 medium', 1],
   ['dinner', 'Beef sirloin steak, grilled', '3 oz', 2], ['dinner', 'Potato, baked with skin', '1 medium', 1.5], ['dinner', 'Green beans, cooked', '1 cup', 1]],
  [['breakfast', 'Bagel, plain', '1 medium', 1], ['breakfast', 'Peanut butter', '2 tbsp', 1], ['breakfast', 'Banana', '1 medium', 1],
   ['lunch', 'Burrito, bean & cheese', '1 burrito', 1], ['lunch', 'Chocolate milk, low-fat', '1 cup', 1],
   ['snack', 'Almonds', '1 oz (23 nuts)', 1], ['snack', 'Dates, Medjool', '1 date', 3],
   ['dinner', 'Chicken thigh, cooked, skinless', '1 thigh', 2], ['dinner', 'Quinoa, cooked', '1 cup', 1.5], ['dinner', 'Bell pepper, red', '1 medium', 1]],
];

export function generateDemoMeals(from: string, until: string, todayKey: string): FoodEntry[] {
  const byName = new Map(FOODS.map((f) => [f.name, f]));
  const out: FoodEntry[] = [];
  const hourNow = new Date().getHours();
  keysBetween(from, until).forEach((date, di) => {
    const tpl = T[di % T.length];
    tpl.forEach(([meal, name, label, qty], i) => {
      if (date === todayKey) {
        const mealHour = { breakfast: 8, lunch: 13, snack: 16, dinner: 19, pre_workout: 6, post_workout: 9 }[meal];
        if (mealHour > hourNow) return;
      }
      const food = byName.get(name)!;
      const s = food.servings.find((x) => x.label === label) ?? food.servings[0];
      out.push({
        id: `demo-meal-${date}-${i}`,
        date,
        meal,
        food,
        servingLabel: s.label,
        servingGrams: s.grams,
        // Portions scaled to an athlete's intake (roughly 2,800-3,300 kcal a day).
        quantity: Math.max(0.5, Math.round(qty * 1.3 * (0.9 + ((di * 7 + i) % 5) * 0.05) * 4) / 4), // quarter servings, as a person would log
        createdAt: Date.now(),
        demo: true,
      });
    });
  });
  return out;
}
