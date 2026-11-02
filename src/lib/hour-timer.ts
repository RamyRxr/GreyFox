import type { DateKey } from '@/types';
import { addDays } from './dates';
import { dayHoursWith } from './day-hours';
import { HOURS_IN_DAY } from './targets';

/**
 * The hours stopwatch: start "Dev", stop it later, and the time is logged.
 *
 * Two of the app's rules meet here, and both are easy to break quietly:
 *
 * - **A day is a calendar date.** An evening from 23:00 to 01:30 is an hour
 *   on one day and an hour and a half on the next — filed whole on the day it
 *   started, every week's rollup would drift.
 * - **A day holds 24 hours.** The Today grid refuses a total over 24, and a
 *   stopwatch left running overnight must not be the way round it. What does
 *   not fit is reported, not silently dropped.
 *
 * Pure; `features/hours` reads the clock and writes what this decides.
 */

/** One day's share of a stopwatch run. */
export interface TimerSlice {
  date: DateKey;
  hours: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** The local calendar date of a moment. */
function localDate(time: Date): DateKey {
  const month = String(time.getMonth() + 1).padStart(2, '0');
  const day = String(time.getDate()).padStart(2, '0');
  return `${time.getFullYear()}-${month}-${day}`;
}

/** Local midnight at the start of a calendar date. */
function midnight(date: DateKey): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).getTime();
}

/**
 * The run from start to end, cut at each local midnight, in hours per day.
 * Rounded to the hundredth of an hour (36 seconds); a share that rounds to
 * nothing is left out rather than written as a zero.
 */
export function splitAcrossDays(startedAt: string, endedAt: string): TimerSlice[] {
  const start = new Date(startedAt).getTime();
  const end = new Date(endedAt).getTime();
  if (!(end > start)) return [];

  const slices: TimerSlice[] = [];
  let date = localDate(new Date(start));
  let from = start;
  while (from < end) {
    const next = midnight(addDays(date, 1));
    const until = Math.min(end, next);
    const hours = round2((until - from) / 3_600_000);
    if (hours > 0) slices.push({ date, hours });
    from = until;
    date = addDays(date, 1);
  }
  return slices;
}

/** What to write for one day: the new total, and how much of the run did and did not fit. */
export interface TimerWrite {
  date: DateKey;
  /** The category's new total for the day. */
  hours: number;
  added: number;
  /** The part of this day's share the 24 hours had no room for. */
  lost: number;
}

/**
 * Each day's share added to what the category already holds that day,
 * capped at the room left in the day's 24 hours.
 *
 * `entries` is date -> category -> hours, everything already logged.
 */
export function stopwatchWrites(
  slices: readonly TimerSlice[],
  entries: Record<DateKey, Record<string, number>>,
  categoryId: string,
): TimerWrite[] {
  return slices.map((slice) => {
    const day = entries[slice.date] ?? {};
    const current = day[categoryId] ?? 0;
    const used = dayHoursWith(day, categoryId, current);
    const room = Math.max(0, round2(HOURS_IN_DAY - used));
    const added = Math.min(slice.hours, room);
    return {
      date: slice.date,
      hours: round2(current + added),
      added: round2(added),
      lost: round2(slice.hours - added),
    };
  });
}

/** How long a stopwatch has been running, as the button shows it: `4:30`, `1:05:07`. */
export function elapsedClock(startedAt: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
