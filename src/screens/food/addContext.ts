import { create } from 'zustand';
import type { MealType } from '../../types';
import { defaultMealForTime } from '../../lib/nutrition';

/** Which meal the Add Food screen logs into; set when opened from a meal section. */
export const useAddContext = create<{ meal: MealType; setMeal(m: MealType): void }>((set) => ({
  meal: defaultMealForTime(),
  setMeal: (meal) => set({ meal }),
}));
