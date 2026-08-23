import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, Meal, NutritionField } from '@/types';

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
