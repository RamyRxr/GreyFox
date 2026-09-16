import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import * as hours from '@/db/repositories/hours';
import { todayKey } from '@/lib';
import type { DateKey, HourCategory } from '@/types';

export type { HoursSnapshot } from '@/db/repositories/hours';

/**
 * The hours domain, as screens see it.
 *
 * These read SQLite through `useLiveQuery`, which re-runs its query whenever
 * the table behind it changes. The signatures are unchanged from when they
 * read an in-memory store — that was the point of the seam, and no screen
 * moved when the store behind it was replaced.
 *
 * ## Three things about `useLiveQuery` that are silent when wrong
 *
 * **It is effect-based, so the first render always returns nothing.** The
 * hooks return an empty value rather than `undefined`, because a screen cannot
 * tell "still loading" from "nothing logged" and there is no loading state
 * worth showing for a local file read.
 *
 * **It reports failure in `error` and then stops updating `data`.** Reading
 * `data` alone makes a broken query look like an empty day. Everything here
 * goes through `useRows`, which rethrows — see the note on it below.
 *
 * **Its `deps` default to `[]`.** A query built from an argument — a date —
 * would subscribe once and then answer for that first date forever, returning
 * confidently wrong rows as you page through the week. Anything a query closes
 * over is passed as a dep, deliberately.
 *
 * It also listens to exactly one table: the one the query selects from. That
 * is enough here because every query below is single-table, but it is the
 * thing to remember before adding a join.
 */

/**
 * `useLiveQuery`, with its failure made impossible to ignore.
 *
 * The hook reports a failed query in `error` and then **stops updating
 * `data`**, which is left holding the `[]` it was initialised with. So reading
 * `data` alone turns a broken query into an empty list — and an empty list is
 * exactly what a day with nothing logged looks like. The screen would render
 * "nothing logged yet" over a database that is fine, or broken, with no way to
 * tell which.
 *
 * A wrong number that reports nothing is the one outcome this app cannot have,
 * so the error is rethrown and the boundary in `app/_layout.tsx` says so. A
 * query failing here means the database is in a state the app does not
 * understand; there is no sensible partial reading of that.
 */
function useRows<T extends Parameters<typeof useLiveQuery>[0]>(
  query: T,
  deps?: unknown[],
): Awaited<T> {
  const { data, error } = useLiveQuery(query, deps);
  if (error) throw error;
  return data;
}

/** Live categories, in sort order. Archived ones are hidden from entry screens. */
export function useHourCategories(): HourCategory[] {
  return useRows(hours.liveCategoriesQuery());
}

/** Every category including archived — for Settings and for historical charts. */
export function useAllHourCategories(): HourCategory[] {
  return useRows(hours.allCategoriesQuery());
}

/** Archived categories, for the restore list in Settings. */
export function useArchivedHourCategories(): HourCategory[] {
  return useRows(hours.archivedCategoriesQuery());
}

/** categoryId -> hours for one day. A missing key means "not logged". */
export function useHourEntries(date: DateKey = todayKey()): Record<string, number> {
  const data = useRows(hours.entriesForDateQuery(date), [date]);
  return useMemo(() => {
    const byCategory: Record<string, number> = {};
    for (const row of data) byCategory[row.categoryId] = row.hours;
    return byCategory;
  }, [data]);
}

/**
 * Every logged day: date -> categoryId -> hours.
 *
 * The raw map, for the Home tab's period rollups. A screen wanting one day
 * uses `useHourEntries`; this exists because a week/month/year total has to
 * walk dates the caller decides on.
 */
export function useAllHourEntries(): Record<DateKey, Record<string, number>> {
  const data = useRows(hours.allEntriesQuery());
  return useMemo(() => {
    const byDate: Record<DateKey, Record<string, number>> = {};
    for (const row of data) (byDate[row.entryDate] ??= {})[row.categoryId] = row.hours;
    return byDate;
  }, [data]);
}

/*
  The writes.

  Each returns the repository function itself. They are module-level and
  therefore stable across renders, so nothing here needs `useCallback` and
  nothing depending on one of them re-runs for a reason that is not a real
  change. They stay hooks so that callers do not change, and so a write that
  later needs context has somewhere to get it.
*/

export function useSetHourEntry() {
  return hours.setHourEntry;
}

export function useAddHourCategory() {
  return hours.addHourCategory;
}

export function useUpdateHourCategory() {
  return hours.updateHourCategory;
}

export function useSetHourCategoryOnGraph() {
  return hours.setHourCategoryOnGraph;
}

export function useSetHourCategoryTargetOnGraph() {
  return hours.setHourCategoryTargetOnGraph;
}

export function useSetAllHourCategoriesOnGraph() {
  return hours.setAllHourCategoriesOnGraph;
}

export function useSetAllHourTargetsOnGraph() {
  return hours.setAllHourTargetsOnGraph;
}

export function useReorderHourCategories() {
  return hours.reorderHourCategories;
}

export function useRestoreAllHourCategories() {
  return hours.restoreAllHourCategories;
}

export function useArchiveHourCategory() {
  return hours.archiveHourCategory;
}

export function useRestoreHourCategory() {
  return hours.restoreHourCategory;
}

/** Reads the whole slice, for the Discard that edit mode on Today needs. */
export function useReadHoursSnapshot() {
  return hours.readHoursSnapshot;
}

export function useRestoreHoursSnapshot() {
  return hours.restoreHoursSnapshot;
}
