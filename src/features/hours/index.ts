import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, HourCategory } from '@/types';

/**
 * The hours domain, as screens see it.
 *
 * Today these read an in-memory store; later they will wrap Drizzle's
 * `useLiveQuery`. The signatures are what stay fixed — that is the point.
 */

/**
 * A note on how these read the store, because it bit once already.
 *
 * Zustand compares the previous and next selector result with `Object.is`. A
 * selector that builds something — `.filter()`, `.sort()`, `?? {}`, a new
 * object — returns a fresh reference every call, so the store looks changed on
 * every render, which re-renders, which builds another fresh reference. That
 * is an infinite loop, and it reports as "Maximum update depth exceeded"
 * somewhere unrelated to the actual cause.
 *
 * So: selectors return a raw slice of state and nothing else, and any
 * filtering, sorting or shaping happens in a `useMemo` keyed on that slice.
 */

/** Live categories, in sort order. Archived ones are hidden from entry screens. */
export function useHourCategories(): HourCategory[] {
  const categories = useAppData((state) => state.hourCategories);
  return useMemo(
    () =>
      categories
        .filter((category) => !category.archivedAt && !category.deletedAt)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories],
  );
}

/** Every category including archived — for Settings and for historical charts. */
export function useAllHourCategories(): HourCategory[] {
  return useAppData((state) => state.hourCategories);
}

/** Archived categories, for the restore list in Settings. */
export function useArchivedHourCategories(): HourCategory[] {
  const categories = useAppData((state) => state.hourCategories);
  return useMemo(() => categories.filter((category) => category.archivedAt), [categories]);
}

/** categoryId -> hours for one day. A missing key means "not logged". */
export function useHourEntries(date: DateKey = todayKey()): Record<string, number> {
  const entries = useAppData((state) => state.hourEntries);
  return useMemo(() => entries[date] ?? {}, [entries, date]);
}

/**
 * Every logged day: date -> categoryId -> hours.
 *
 * The raw map, for the Home tab's period rollups. A screen wanting one day
 * uses `useHourEntries`; this exists because a week/month/year total has to
 * walk dates the caller decides on, and filtering here would mean a fresh
 * object every render (see the note above).
 */
export function useAllHourEntries(): Record<DateKey, Record<string, number>> {
  return useAppData((state) => state.hourEntries);
}

export function useSetHourEntry() {
  return useAppData((state) => state.setHourEntry);
}

export function useAddHourCategory() {
  return useAppData((state) => state.addHourCategory);
}

export function useUpdateHourCategory() {
  return useAppData((state) => state.updateHourCategory);
}

export function useSetHourCategoryOnGraph() {
  return useAppData((state) => state.setHourCategoryOnGraph);
}

export function useSetHourCategoryTargetOnGraph() {
  return useAppData((state) => state.setHourCategoryTargetOnGraph);
}

export function useSetAllHourCategoriesOnGraph() {
  return useAppData((state) => state.setAllHourCategoriesOnGraph);
}

export function useSetAllHourTargetsOnGraph() {
  return useAppData((state) => state.setAllHourTargetsOnGraph);
}

export function useReorderHourCategories() {
  return useAppData((state) => state.reorderHourCategories);
}

export function useRestoreAllHourCategories() {
  return useAppData((state) => state.restoreAllHourCategories);
}

export function useArchiveHourCategory() {
  return useAppData((state) => state.archiveHourCategory);
}

export function useRestoreHourCategory() {
  return useAppData((state) => state.restoreHourCategory);
}
