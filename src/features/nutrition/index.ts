import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, NutritionField } from '@/types';

export function useNutritionFields(): NutritionField[] {
  return useAppData((state) =>
    state.nutritionFields
      .filter((field) => !field.archivedAt && !field.deletedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  );
}

export function useNutritionEntries(date: DateKey = todayKey()): Record<string, number> {
  return useAppData((state) => state.nutritionEntries[date] ?? {});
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

export function useArchivedNutritionFields(): NutritionField[] {
  return useAppData((state) => state.nutritionFields.filter((f) => f.archivedAt));
}

export function useRestoreNutritionField() {
  return useAppData((state) => state.restoreNutritionField);
}
