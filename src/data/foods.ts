import type { Food, Serving } from '../types';

/**
 * Built-in offline food database.
 * Values are per 100 g, taken from USDA FoodData Central (SR Legacy / Foundation Foods) and rounded.
 * Column order: kcal, protein, carbs, fat, fiber, sugar, satFat, sodium(mg), potassium(mg), calcium(mg), iron(mg), vitC(mg)
 * Serving weights follow USDA household measures.
 */
type Row = [string, string, number[], [string, number][]];

const ROWS: Row[] = [
  // Grains & starches
  ['Oats, rolled, dry', 'Grains', [379, 13.2, 67.7, 6.5, 10.1, 1, 1.1, 6, 362, 52, 4.3, 0], [['½ cup', 40], ['1 cup', 81]]],
  ['Oatmeal, cooked with water', 'Grains', [71, 2.5, 12, 1.5, 1.7, 0.3, 0.3, 4, 70, 9, 0.9, 0], [['1 cup', 234]]],
  ['White rice, cooked', 'Grains', [130, 2.7, 28.2, 0.3, 0.4, 0.1, 0.1, 1, 35, 10, 1.2, 0], [['1 cup', 158], ['½ cup', 79]]],
  ['Brown rice, cooked', 'Grains', [123, 2.7, 25.6, 1, 1.6, 0.2, 0.3, 4, 86, 3, 0.6, 0], [['1 cup', 202]]],
  ['Quinoa, cooked', 'Grains', [120, 4.4, 21.3, 1.9, 2.8, 0.9, 0.2, 7, 172, 17, 1.5, 0], [['1 cup', 185]]],
  ['Pasta, cooked', 'Grains', [158, 5.8, 30.9, 0.9, 1.8, 0.6, 0.2, 1, 44, 7, 1.3, 0], [['1 cup', 140]]],
  ['Whole wheat bread', 'Grains', [252, 12.4, 42.7, 3.5, 6, 4.4, 0.7, 450, 250, 161, 2.5, 0], [['1 slice', 32]]],
  ['White bread', 'Grains', [266, 7.6, 50.6, 3.3, 2.4, 5.7, 0.7, 490, 117, 151, 3.6, 0], [['1 slice', 29]]],
  ['Bagel, plain', 'Grains', [257, 10, 50.5, 1.6, 2.2, 5.1, 0.2, 439, 82, 86, 3.2, 0], [['1 medium', 105]]],
  ['Flour tortilla', 'Grains', [306, 8.2, 50, 7.8, 3.5, 3.6, 2.9, 732, 125, 146, 3.6, 0], [['1 medium (8")', 49]]],
  ['Potato, baked with skin', 'Starches', [93, 2.5, 21.2, 0.1, 2.2, 1.2, 0, 10, 535, 15, 1.1, 9.6], [['1 medium', 173]]],
  ['Sweet potato, baked', 'Starches', [90, 2, 20.7, 0.2, 3.3, 6.5, 0, 36, 475, 38, 0.7, 19.6], [['1 medium', 114]]],
  ['Granola', 'Grains', [471, 10, 64, 20, 5.3, 20, 3.7, 26, 427, 76, 3, 1], [['½ cup', 61]]],
  ['Corn flakes cereal', 'Grains', [357, 7.5, 84, 0.4, 3.3, 9.5, 0.1, 729, 168, 5, 28.9, 0], [['1 cup', 28]]],
  ['Rice cakes, plain', 'Grains', [387, 8.2, 81.5, 2.8, 4.2, 0.9, 0.6, 29, 290, 11, 1.5, 0], [['1 cake', 9]]],
  // Protein
  ['Chicken breast, cooked, skinless', 'Protein', [165, 31, 0, 3.6, 0, 0, 1, 74, 256, 15, 1, 0], [['100 g', 100], ['1 breast', 172]]],
  ['Chicken thigh, cooked, skinless', 'Protein', [209, 26, 0, 10.9, 0, 0, 3, 95, 269, 12, 1.3, 0], [['1 thigh', 116]]],
  ['Turkey breast, roasted', 'Protein', [147, 30.1, 0, 2.1, 0, 0, 0.6, 99, 249, 10, 0.7, 0], [['3 oz', 85]]],
  ['Ground beef 90% lean, cooked', 'Protein', [217, 26.1, 0, 11.7, 0, 0, 4.6, 76, 360, 12, 2.8, 0], [['3 oz', 85]]],
  ['Beef sirloin steak, grilled', 'Protein', [206, 30.5, 0, 8.4, 0, 0, 3.3, 66, 380, 23, 2, 0], [['3 oz', 85]]],
  ['Salmon, Atlantic, cooked', 'Protein', [206, 22.1, 0, 12.4, 0, 0, 2.5, 61, 384, 15, 0.3, 3.7], [['1 fillet', 154], ['3 oz', 85]]],
  ['Tuna, canned in water, drained', 'Protein', [116, 25.5, 0, 0.8, 0, 0, 0.2, 338, 237, 11, 1.5, 0], [['1 can', 165]]],
  ['Shrimp, cooked', 'Protein', [99, 24, 0.2, 0.3, 0, 0, 0.1, 111, 259, 70, 0.5, 0], [['3 oz', 85]]],
  ['Cod, cooked', 'Protein', [105, 22.8, 0, 0.9, 0, 0, 0.2, 78, 244, 14, 0.5, 1], [['1 fillet', 180]]],
  ['Egg, whole, large', 'Protein', [143, 12.6, 0.7, 9.5, 0, 0.4, 3.1, 142, 138, 56, 1.8, 0], [['1 large', 50]]],
  ['Egg white', 'Protein', [52, 10.9, 0.7, 0.2, 0, 0.7, 0, 166, 163, 7, 0.1, 0], [['1 large', 33]]],
  ['Tofu, firm', 'Protein', [144, 17.3, 2.8, 8.7, 2.3, 0.6, 1.3, 14, 237, 683, 2.7, 0.2], [['½ cup', 126]]],
  ['Tempeh', 'Protein', [192, 20.3, 7.6, 10.8, 0, 0, 2.2, 9, 412, 111, 2.7, 0], [['3 oz', 84]]],
  ['Whey protein powder', 'Protein', [400, 80, 8, 6, 0, 4, 3, 160, 500, 400, 1, 0], [['1 scoop', 30]]],
  ['Black beans, cooked', 'Legumes', [132, 8.9, 23.7, 0.5, 8.7, 0.3, 0.1, 1, 355, 27, 2.1, 0], [['1 cup', 172]]],
  ['Chickpeas, cooked', 'Legumes', [164, 8.9, 27.4, 2.6, 7.6, 4.8, 0.3, 7, 291, 49, 2.9, 1.3], [['1 cup', 164]]],
  ['Lentils, cooked', 'Legumes', [116, 9, 20.1, 0.4, 7.9, 1.8, 0.1, 2, 369, 19, 3.3, 1.5], [['1 cup', 198]]],
  ['Hummus', 'Legumes', [166, 7.9, 14.3, 9.6, 6, 0.3, 1.4, 379, 228, 38, 2.4, 0], [['2 tbsp', 30]]],
  // Dairy
  ['Greek yogurt, plain, nonfat', 'Dairy', [59, 10.2, 3.6, 0.4, 0, 3.2, 0.1, 36, 141, 110, 0.1, 0], [['1 container', 170], ['1 cup', 245]]],
  ['Greek yogurt, plain, whole milk', 'Dairy', [97, 9, 3.98, 5, 0, 4, 2.4, 35, 141, 100, 0, 0], [['1 container', 170]]],
  ['Milk, 2%', 'Dairy', [50, 3.3, 4.8, 2, 0, 5.1, 1.1, 47, 140, 120, 0, 0.2], [['1 cup', 244]]],
  ['Milk, whole', 'Dairy', [61, 3.2, 4.8, 3.3, 0, 5.1, 1.9, 43, 132, 113, 0, 0], [['1 cup', 244]]],
  ['Skim milk', 'Dairy', [34, 3.4, 5, 0.1, 0, 5.1, 0.1, 42, 156, 122, 0, 0], [['1 cup', 245]]],
  ['Chocolate milk, low-fat', 'Dairy', [63, 3.2, 10.4, 1, 0.3, 9.5, 0.6, 61, 169, 109, 0.3, 0], [['1 cup', 250]]],
  ['Cottage cheese, low-fat 2%', 'Dairy', [81, 10.5, 4.8, 2.3, 0, 4, 1.2, 308, 125, 91, 0.2, 0], [['½ cup', 113]]],
  ['Cheddar cheese', 'Dairy', [403, 22.9, 3.4, 33.3, 0, 0.3, 19, 653, 76, 710, 0.1, 0], [['1 slice', 28]]],
  ['Mozzarella, part-skim', 'Dairy', [254, 24.3, 2.8, 15.9, 0, 1.1, 10.1, 619, 95, 782, 0.2, 0], [['1 oz', 28]]],
  ['Soy milk, unsweetened', 'Dairy alternatives', [33, 2.9, 1.7, 1.6, 0.4, 0.2, 0.2, 51, 122, 123, 0.4, 0], [['1 cup', 243]]],
  ['Almond milk, unsweetened', 'Dairy alternatives', [15, 0.6, 0.3, 1.2, 0.2, 0, 0.1, 72, 67, 184, 0.3, 0], [['1 cup', 240]]],
  // Fruit
  ['Banana', 'Fruit', [89, 1.1, 22.8, 0.3, 2.6, 12.2, 0.1, 1, 358, 5, 0.3, 8.7], [['1 medium', 118], ['1 large', 136]]],
  ['Apple', 'Fruit', [52, 0.3, 13.8, 0.2, 2.4, 10.4, 0, 1, 107, 6, 0.1, 4.6], [['1 medium', 182]]],
  ['Orange', 'Fruit', [47, 0.9, 11.8, 0.1, 2.4, 9.4, 0, 0, 181, 40, 0.1, 53.2], [['1 medium', 131]]],
  ['Blueberries', 'Fruit', [57, 0.7, 14.5, 0.3, 2.4, 10, 0, 1, 77, 6, 0.3, 9.7], [['1 cup', 148]]],
  ['Strawberries', 'Fruit', [32, 0.7, 7.7, 0.3, 2, 4.9, 0, 1, 153, 16, 0.4, 58.8], [['1 cup, halves', 152]]],
  ['Grapes', 'Fruit', [69, 0.7, 18.1, 0.2, 0.9, 15.5, 0.1, 2, 191, 10, 0.4, 3.2], [['1 cup', 151]]],
  ['Mango', 'Fruit', [60, 0.8, 15, 0.4, 1.6, 13.7, 0.1, 1, 168, 11, 0.2, 36.4], [['1 cup, pieces', 165]]],
  ['Pineapple', 'Fruit', [50, 0.5, 13.1, 0.1, 1.4, 9.9, 0, 1, 109, 13, 0.3, 47.8], [['1 cup, chunks', 165]]],
  ['Watermelon', 'Fruit', [30, 0.6, 7.6, 0.2, 0.4, 6.2, 0, 1, 112, 7, 0.2, 8.1], [['1 cup, diced', 152]]],
  ['Dates, Medjool', 'Fruit', [277, 1.8, 75, 0.2, 6.7, 66, 0, 1, 696, 64, 0.9, 0], [['1 date', 24]]],
  ['Raisins', 'Fruit', [299, 3.1, 79.2, 0.5, 3.7, 59.2, 0.1, 11, 749, 50, 1.9, 2.3], [['small box', 43]]],
  ['Avocado', 'Fruit', [160, 2, 8.5, 14.7, 6.7, 0.7, 2.1, 7, 485, 12, 0.6, 10], [['½ fruit', 100], ['1 fruit', 201]]],
  // Vegetables
  ['Broccoli, cooked', 'Vegetables', [35, 2.4, 7.2, 0.4, 3.3, 1.4, 0.1, 41, 293, 40, 0.7, 64.9], [['1 cup', 156]]],
  ['Spinach, raw', 'Vegetables', [23, 2.9, 3.6, 0.4, 2.2, 0.4, 0.1, 79, 558, 99, 2.7, 28.1], [['1 cup', 30]]],
  ['Mixed salad greens', 'Vegetables', [17, 1.2, 3.3, 0.3, 2.1, 1.2, 0, 28, 247, 33, 1, 10], [['2 cups', 85]]],
  ['Carrots, raw', 'Vegetables', [41, 0.9, 9.6, 0.2, 2.8, 4.7, 0, 69, 320, 33, 0.3, 5.9], [['1 medium', 61]]],
  ['Tomato, raw', 'Vegetables', [18, 0.9, 3.9, 0.2, 1.2, 2.6, 0, 5, 237, 10, 0.3, 13.7], [['1 medium', 123]]],
  ['Bell pepper, red', 'Vegetables', [31, 1, 6, 0.3, 2.1, 4.2, 0, 4, 211, 7, 0.4, 127.7], [['1 medium', 119]]],
  ['Cucumber', 'Vegetables', [15, 0.7, 3.6, 0.1, 0.5, 1.7, 0, 2, 147, 16, 0.3, 2.8], [['1 cup, sliced', 104]]],
  ['Green beans, cooked', 'Vegetables', [35, 1.9, 7.9, 0.3, 3.2, 1.6, 0.1, 1, 146, 44, 0.7, 9.7], [['1 cup', 125]]],
  ['Corn, sweet, cooked', 'Vegetables', [96, 3.4, 21, 1.5, 2.4, 4.5, 0.2, 1, 218, 3, 0.5, 5.5], [['1 ear', 103]]],
  ['Peas, green, cooked', 'Vegetables', [84, 5.4, 15.6, 0.2, 5.5, 5.9, 0, 3, 271, 27, 1.5, 14.2], [['1 cup', 160]]],
  // Fats, nuts, seeds
  ['Olive oil', 'Fats', [884, 0, 0, 100, 0, 0, 13.8, 2, 1, 1, 0.6, 0], [['1 tbsp', 13.5], ['1 tsp', 4.5]]],
  ['Butter', 'Fats', [717, 0.9, 0.1, 81.1, 0, 0.1, 51.4, 643, 24, 24, 0, 0], [['1 tbsp', 14]]],
  ['Peanut butter', 'Nuts & seeds', [588, 25.1, 20, 50.4, 6, 9.2, 10.3, 459, 558, 43, 1.9, 0], [['2 tbsp', 32]]],
  ['Almonds', 'Nuts & seeds', [579, 21.2, 21.6, 49.9, 12.5, 4.4, 3.8, 1, 733, 269, 3.7, 0], [['1 oz (23 nuts)', 28]]],
  ['Walnuts', 'Nuts & seeds', [654, 15.2, 13.7, 65.2, 6.7, 2.6, 6.1, 2, 441, 98, 2.9, 1.3], [['1 oz', 28]]],
  ['Cashews', 'Nuts & seeds', [553, 18.2, 30.2, 43.9, 3.3, 5.9, 7.8, 12, 660, 37, 6.7, 0.5], [['1 oz', 28]]],
  ['Chia seeds', 'Nuts & seeds', [486, 16.5, 42.1, 30.7, 34.4, 0, 3.3, 16, 407, 631, 7.7, 1.6], [['1 tbsp', 12]]],
  // Sports nutrition
  ['Sports drink', 'Sports nutrition', [26, 0, 6.4, 0, 0, 5.6, 0, 41, 11, 0, 0, 0], [['1 bottle (591 ml)', 591], ['1 cup', 240]]],
  ['Energy gel', 'Sports nutrition', [250, 0, 62.5, 0, 0, 25, 0, 156, 125, 0, 0, 0], [['1 gel', 32]]],
  ['Energy bar (oat-based)', 'Sports nutrition', [400, 10, 66, 10, 6, 26, 2, 200, 300, 60, 2.5, 0], [['1 bar', 68]]],
  ['Protein bar', 'Sports nutrition', [350, 33, 37, 11, 10, 3, 4, 300, 250, 200, 2, 0], [['1 bar', 60]]],
  ['Recovery shake, ready-to-drink', 'Sports nutrition', [60, 6.7, 5, 1.2, 0.4, 3.3, 0.5, 60, 200, 200, 0.5, 4], [['1 bottle (330 ml)', 330]]],
  ['Honey', 'Sweets', [304, 0.3, 82.4, 0, 0.2, 82.1, 0, 4, 52, 6, 0.4, 0.5], [['1 tbsp', 21]]],
  ['Maple syrup', 'Sweets', [260, 0, 67, 0.1, 0, 60.5, 0, 12, 212, 102, 0.1, 0], [['1 tbsp', 20]]],
  ['Dark chocolate 70-85%', 'Sweets', [598, 7.8, 45.9, 42.6, 10.9, 24, 24.5, 20, 715, 73, 11.9, 0], [['1 oz', 28]]],
  // Drinks
  ['Orange juice', 'Drinks', [45, 0.7, 10.4, 0.2, 0.2, 8.4, 0, 1, 200, 11, 0.2, 50], [['1 cup', 248]]],
  ['Coffee, brewed', 'Drinks', [1, 0.1, 0, 0, 0, 0, 0, 2, 49, 2, 0, 0], [['1 cup', 237]]],
  ['Coconut water', 'Drinks', [19, 0.7, 3.7, 0.2, 1.1, 2.6, 0.2, 105, 250, 24, 0.3, 2.4], [['1 cup', 240]]],
  // Prepared foods
  ['Pizza, cheese, regular crust', 'Prepared', [266, 11.4, 33.3, 9.7, 2.3, 3.6, 4.5, 598, 172, 188, 2.5, 0.5], [['1 slice', 107]]],
  ['Burrito, bean & cheese', 'Prepared', [189, 7.5, 27.4, 5.9, 3.1, 1.7, 2.9, 412, 233, 107, 1.6, 0.6], [['1 burrito', 200]]],
  ['Sushi, salmon roll', 'Prepared', [150, 6, 27, 2, 1, 4, 0.4, 330, 140, 10, 0.7, 1], [['6 pieces', 165]]],
  ['Chicken caesar salad', 'Prepared', [127, 10, 4.5, 8, 1, 1.4, 1.9, 280, 220, 70, 0.8, 8], [['1 bowl', 300]]],
  ['Pancakes, plain', 'Prepared', [227, 6.4, 28.3, 9.7, 0, 5, 2.1, 439, 132, 219, 1.8, 0], [['1 pancake (6")', 77]]],
];

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export const FOODS: Food[] = ROWS.map(([name, category, v, servings]) => {
  const [kcal, protein, carbs, fat, fiber, sugar, satFat, sodium, potassium, calcium, iron, vitC] = v;
  const s: Serving[] = servings.map(([label, grams]) => ({ label, grams }));
  if (!s.some((x) => x.label === 'g')) s.push({ label: 'g', grams: 1 });
  return {
    id: `usda-${slug(name)}`,
    name,
    category,
    source: 'usda',
    servings: s,
    per100: { kcal, protein, carbs, fat, fiber, sugar, satFat, sodium, potassium, calcium, iron, vitC },
  };
});

/** Rank: exact/prefix word matches first, then substring matches. Every query word must match. */
export function searchFoods(foods: Food[], query: string, limit = 40): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return foods.slice(0, limit);
  const words = q.split(/\s+/);
  const scored: { f: Food; s: number }[] = [];
  for (const f of foods) {
    const hay = `${f.name} ${f.brand ?? ''} ${f.category ?? ''}`.toLowerCase();
    if (!words.every((w) => hay.includes(w))) continue;
    const name = f.name.toLowerCase();
    let s = 0;
    if (name.startsWith(q)) s += 10;
    if (name.split(/[\s,]+/).some((t) => t.startsWith(words[0]))) s += 5;
    s -= name.length / 100;
    scored.push({ f, s });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.f);
}
