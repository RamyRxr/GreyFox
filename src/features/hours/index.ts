import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, HourCategory } from '@/types';

/**
 * The hours domain, as screens see it.
 *
 * Today these read an in-memory store; later they will wrap Drizzle's
 * `useLiveQuery`. The signatures are what stay fixed — that is the point.
 */

/** Live categories, in sort order. Archived ones are hidden from entry screens. */
export function useHourCategories(): HourCategory[] {
  return useAppData((state) =>
    state.hourCategories
      .filter((category) => !category.archivedAt && !category.deletedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  );
}

/** Every category including archived — for Settings and for historical charts. */
export function useAllHourCategories(): HourCategory[] {
  return useAppData((state) => state.hourCategories);
}

/** categoryId -> hours for one day. A missing key means "not logged". */
export function useHourEntries(date: DateKey = todayKey()): Record<string, number> {
  return useAppData((state) => state.hourEntries[date] ?? {});
}

export function useSetHourEntry() {
  return useAppData((state) => state.setHourEntry);
}

export function useAddHourCategory() {
  return useAppData((state) => state.addHourCategory);
}

export function useArchiveHourCategory() {
  return useAppData((state) => state.archiveHourCategory);
}

/** Archived categories, for the restore list in Settings. */
export function useArchivedHourCategories(): HourCategory[] {
  return useAppData((state) => state.hourCategories.filter((c) => c.archivedAt));
}

export function useRestoreHourCategory() {
  return useAppData((state) => state.restoreHourCategory);
}
