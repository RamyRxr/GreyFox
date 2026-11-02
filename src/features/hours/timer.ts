import { useMemo } from 'react';

import { guard } from '@/db/write';
import * as hours from '@/db/repositories/hours';
import { stamp } from '@/db/entity';
import { splitAcrossDays, stopwatchWrites } from '@/lib';
import type { DateKey } from '@/types';

/** Everything already logged: date -> category -> hours, read at the moment of stopping. */
function loggedNow(): Record<DateKey, Record<string, number>> {
  const byDate: Record<DateKey, Record<string, number>> = {};
  for (const row of hours.allEntriesQuery().all()) (byDate[row.entryDate] ??= {})[row.categoryId] = row.hours;
  return byDate;
}

/**
 * Stops one stopwatch and logs it. Resolves how many hours had no room in
 * their day's 24 — zero almost always; more when it was left running.
 */
function stop(categoryId: string): number {
  const row = hours.allCategoriesQuery().all().find((category) => category.id === categoryId);
  if (!row?.timerStartedAt) return 0;
  const slices = splitAcrossDays(row.timerStartedAt, stamp());
  const writes = stopwatchWrites(slices, loggedNow(), categoryId);
  hours.stopHourTimer(categoryId, writes);
  return writes.reduce((total, write) => total + write.lost, 0);
}

/** Stops a category's stopwatch if it is running, logging its time; a no-op otherwise. */
export function stopHourTimerOf(categoryId: string): number {
  return stop(categoryId);
}

/**
 * Starts one stopwatch. **One runs at a time**: whatever is running is
 * stopped and logged first, because an hour cannot be spent on two things,
 * and two stopwatches left running together would fill the day twice over.
 * Resolves the hours the stopped one could not fit, as `stop` does.
 */
function start(categoryId: string): number {
  let lost = 0;
  for (const category of hours.allCategoriesQuery().all()) {
    if (category.timerStartedAt && category.id !== categoryId) lost += stop(category.id);
  }
  hours.startHourTimer(categoryId, stamp());
  return lost;
}

/**
 * The hours stopwatch: start a category, stop it later, and the time is
 * logged against the days it ran on. See `lib/hour-timer.ts` for how a run is
 * split at midnight and kept inside each day's 24 hours.
 *
 * The start lives in the category's row, so a stopwatch survives the app
 * being closed or killed and is still running when it comes back.
 */
export function useHourTimer() {
  return useMemo(
    () => ({
      startTimer: guard(start),
      stopTimer: guard(stop),
    }),
    [],
  );
}
