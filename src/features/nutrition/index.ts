import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';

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

/** Every field including archived — for Settings and for historical charts. */
export function useAllNutritionFields(): NutritionField[] {
  return useAppData((state) => state.nutritionFields);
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

/**
 * Every logged day's meals: date -> meals.
 *
 * The raw map, for the Home tab's period rollups — the same reasoning as
 * `useAllHourEntries`. Totals per field are derived by the caller, because a
 * period decides for itself which dates it covers.
 */
export function useAllMeals(): Record<DateKey, Meal[]> {
  return useAppData((state) => state.meals);
}

export function useMealActions() {
  const addMeal = useAppData((state) => state.addMeal);
  const updateMeal = useAppData((state) => state.updateMeal);
  const removeMeal = useAppData((state) => state.removeMeal);
  return { addMeal, updateMeal, removeMeal };
}

/** The saved recipes. */
export function useSavedMeals(): SavedMeal[] {
  return useAppData((state) => state.savedMeals);
}

export function useSavedMealActions() {
  const addSavedMeal = useAppData((state) => state.addSavedMeal);
  const updateSavedMeal = useAppData((state) => state.updateSavedMeal);
  const removeSavedMeal = useAppData((state) => state.removeSavedMeal);
  const restoreSavedMeal = useAppData((state) => state.restoreSavedMeal);
  return { addSavedMeal, updateSavedMeal, removeSavedMeal, restoreSavedMeal };
}

export function useAddNutritionField() {
  return useAppData((state) => state.addNutritionField);
}

export function useUpdateNutritionField() {
  return useAppData((state) => state.updateNutritionField);
}

export function useSetNutritionFieldOnGraph() {
  return useAppData((state) => state.setNutritionFieldOnGraph);
}

export function useSetNutritionFieldTargetOnGraph() {
  return useAppData((state) => state.setNutritionFieldTargetOnGraph);
}

export function useSetAllNutritionFieldsOnGraph() {
  return useAppData((state) => state.setAllNutritionFieldsOnGraph);
}

export function useSetAllNutritionTargetsOnGraph() {
  return useAppData((state) => state.setAllNutritionTargetsOnGraph);
}

export function useArchiveNutritionField() {
  return useAppData((state) => state.archiveNutritionField);
}

export function useRestoreAllNutritionFields() {
  return useAppData((state) => state.restoreAllNutritionFields);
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
  const restoreFood = useAppData((state) => state.restoreFood);
  return { addFood, updateFood, removeFood, restoreFood };
}

/** Rounds to one decimal — the precision a kitchen scale actually gives. */
const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Scales a food's per-100 g values to an actual portion.
 *
 * The whole point of storing per 100 g: one saved entry serves every portion,
 * and the arithmetic happens here once rather than in the user's head daily.
 * Only the fields the food actually carries are scaled, so a food with no fat
 * figure contributes nothing to fat rather than contributing a zero.
 */
function scaleFood(food: Food, grams: number): Record<string, number> {
  const factor = grams / 100;
  const out: Record<string, number> = {};
  for (const [fieldId, per100] of Object.entries(food.per100g)) {
    out[fieldId] = round1(per100 * factor);
  }
  return out;
}

/**
 * What a list of foods-and-weights adds up to.
 *
 * This is the one place the sum is computed — the meals sheet, the recipe
 * editor and the saved-meal list all call it. Three copies of this loop is
 * three places for the totals to disagree with each other.
 *
 * An item whose food has since been deleted is skipped rather than counted as
 * zero, which keeps a missing ingredient visible instead of silently shrinking
 * the meal.
 */
export function totalsForItems(
  items: MealItem[],
  foods: Food[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const item of items) {
    const food = foods.find((candidate) => candidate.id === item.foodId);
    if (!food) continue;
    for (const [fieldId, value] of Object.entries(scaleFood(food, item.grams))) {
      totals[fieldId] = round1((totals[fieldId] ?? 0) + value);
    }
  }
  return totals;
}
