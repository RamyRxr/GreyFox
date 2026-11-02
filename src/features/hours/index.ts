import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as hours from '@/db/repositories/hours';
import { useStrings } from '@/i18n';
import { withBuiltInNames } from '@/i18n/built-in';
import { groupTargetChanges, todayKey, type TargetHistory } from '@/lib';
import type { DateKey, HourCategory } from '@/types';
import { stopHourTimerOf } from './timer';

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
 * goes through `useRows` in `db/live.ts`, which rethrows.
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
 * Categories as shown: a built-in one still named "Sleep" reads "Sommeil" in
 * French, one the user named reads as written. See `withBuiltInNames`.
 */
function useShown(rows: HourCategory[]): HourCategory[] {
  const { language } = useStrings();
  return useMemo(() => withBuiltInNames(language, 'hourCategory', rows), [language, rows]);
}

/** Live categories, in sort order. Archived ones are hidden from entry screens. */
export function useHourCategories(): HourCategory[] {
  return useShown(useRows(hours.liveCategoriesQuery()));
}

/** Every category including archived — for Settings and for historical charts. */
export function useAllHourCategories(): HourCategory[] {
  return useShown(useRows(hours.allCategoriesQuery()));
}

/** Archived categories, for the restore list in Settings. */
export function useArchivedHourCategories(): HourCategory[] {
  return useShown(useRows(hours.archivedCategoriesQuery()));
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

/**
 * Every category's goal history.
 *
 * A category has no goal of its own any more — its goal depends on the day.
 * Read one day's with `targetOn(history[categoryId], date)`; see
 * `lib/target-history.ts` for why a goal is a history.
 */
export function useHourTargets(): TargetHistory {
  const data = useRows(hours.targetsQuery());
  return useMemo(
    () => groupTargetChanges(data.map((row) => ({ ...row, ownerId: row.categoryId }))),
    [data],
  );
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
  return guard(hours.setHourEntry);
}

export function useAddHourCategory() {
  return guard(hours.addHourCategory);
}

export function useUpdateHourCategory() {
  return guard(hours.updateHourCategory);
}

/** Sets a goal from a day onward. Refuses a past day — see `setHourTarget`. */
export function useSetHourTarget() {
  return guard(hours.setHourTarget);
}

export function useSetHourCategoryOnGraph() {
  return guard(hours.setHourCategoryOnGraph);
}

export function useSetHourCategoryTargetOnGraph() {
  return guard(hours.setHourCategoryTargetOnGraph);
}

export function useSetAllHourCategoriesOnGraph() {
  return guard(hours.setAllHourCategoriesOnGraph);
}

export function useSetAllHourTargetsOnGraph() {
  return guard(hours.setAllHourTargetsOnGraph);
}

export function useRestoreAllHourCategories() {
  return guard(hours.restoreAllHourCategories);
}

/**
 * Archives a category — stopping its stopwatch first, if it is running.
 * An archived category leaves Today, so a stopwatch left on it would run on
 * where nothing shows it; its time is logged instead.
 */
export function useArchiveHourCategory() {
  return guard((id: string) => {
    stopHourTimerOf(id);
    hours.archiveHourCategory(id);
  });
}

export function useRestoreHourCategory() {
  return guard(hours.restoreHourCategory);
}

/** Reads the whole slice, for the Discard that edit mode on Today needs. */
export function useReadHoursSnapshot() {
  return hours.readHoursSnapshot;
}

export function useRestoreHoursSnapshot() {
  return guard(hours.restoreHoursSnapshot);
}

export { useHourTimer } from './timer';
