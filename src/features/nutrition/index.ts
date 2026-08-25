import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, Food, Meal, NutritionField } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

export function useNutritionFields(): NutritionField[] {
  const fields = useAppData((state) => state.nutritionFields);
  return useMemo(
    () =>
      fields
        .filter((field) => !field.archivedAt && !field.deletedAt)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [fields],
  );
}

export function useArchivedNutritionFields(): NutritionField[] {
  const fields = useAppData((state) => state.nutritionFields);
  return useMemo(() => fields.filter((field) => field.archivedAt), [fields]);
}

export function useMeals(date: DateKey = todayKey()): Meal[] {
  const meals = useAppData((state) => state.meals);
  return useMemo(() => meals[date] ?? [], [meals, date]);
}

/**
 * The day's totals, summed from its meals.
 *
 * Derived rather than stored, for the usual reason: a stored total goes stale
 * the first time a meal is corrected, and nothing reports it.
 */
export function useNutritionTotals(date: DateKey = todayKey()): Record<string, number> {
  const meals = useAppData((state) => state.meals);
  return useMemo(() => {
    const totals: Record<string, number> = {};
    for (const meal of meals[date] ?? []) {
      for (const [fieldId, value] of Object.entries(meal.values)) {
        totals[fieldId] = (totals[fieldId] ?? 0) + value;
      }
    }
    return totals;
  }, [meals, date]);
}

export function useMealActions() {
  const addMeal = useAppData((state) => state.addMeal);
  const updateMeal = useAppData((state) => state.updateMeal);
  const removeMeal = useAppData((state) => state.removeMeal);
  return { addMeal, updateMeal, removeMeal };
}

export function useAddNutritionField() {
  return useAppData((state) => state.addNutritionField);
}

export function useArchiveNutritionField() {
  return useAppData((state) => state.archiveNutritionField);
}

export function useRestoreNutritionField() {
  return useAppData((state) => state.restoreNutritionField);
}

/** The saved food library. */
export function useFoods(): Food[] {
  return useAppData((state) => state.foods);
}

export function useFoodActions() {
  const addFood = useAppData((state) => state.addFood);
  const updateFood = useAppData((state) => state.updateFood);
  const removeFood = useAppData((state) => state.removeFood);
  return { addFood, updateFood, removeFood };
}

/**
 * Scales a food's per-100 g values to an actual portion.
 *
 * The whole point of storing per 100 g: one saved entry serves every portion,
 * and the arithmetic happens here once rather than in the user's head daily.
 * Every field the food carries is scaled, so a nutrition field added later is
 * handled without touching this.
 */
export function scaleFood(food: Food, grams: number): Record<string, number> {
  const factor = grams / 100;
  const out: Record<string, number> = {};
  for (const [fieldId, per100] of Object.entries(food.per100g)) {
    out[fieldId] = Math.round(per100 * factor * 10) / 10;
  }
  return out;
}
