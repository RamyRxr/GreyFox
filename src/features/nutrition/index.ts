import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, NutritionField } from '@/types';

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

export function useNutritionEntries(date: DateKey = todayKey()): Record<string, number> {
  const entries = useAppData((state) => state.nutritionEntries);
  return useMemo(() => entries[date] ?? {}, [entries, date]);
}

export function useSetNutritionEntry() {
  return useAppData((state) => state.setNutritionEntry);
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
