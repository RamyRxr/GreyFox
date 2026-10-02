import type { DateKey } from '@/types';

import { localDateKey, todayKey, toDateKey } from './streak';

/**
 * Week/month bucketing.
 *
 * All of this stays in `'YYYY-MM-DD'` space and does its arithmetic in UTC,
 * never in local time. A day here is a calendar date, not an instant — the
 * moment a timestamp gets involved, a Sunday entry logged at 23:30 lands in
 * the wrong week and every rollup drifts by one.
 *
 * This is the layer where being wrong is silent, so it is also the layer that
 * gets tests first.
 */

const MS_PER_DAY = 86_400_000;

/** Month names, January first. One table, so no screen keeps its own copy to drift. */
export const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;
export const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/** Weekday names, Sunday first — the order `dayOfWeek` counts in. */
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAY_LONG = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
] as const;

/**
 * Whether `value` is a real calendar day written as `YYYY-MM-DD`.
 *
 * For dates that arrive from outside the app — a link's `?date=` — before
 * anything reads or writes against them. `hello` fails, and so does
 * `2026-02-30`: a day on no calendar, once logged against, would be saved
 * forever and sort among real days as nonsense.
 */
export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function addDays(date: DateKey, days: number): DateKey {
  const [year, month, day] = date.split('-').map(Number);
  return toDateKey(new Date(Date.UTC(year, month - 1, day + days)));
}

/** 0 = Sunday … 6 = Saturday, computed in UTC so it cannot shift. */
export function dayOfWeek(date: DateKey): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** The first day of the week containing `date`, honouring the user's setting. */
export function startOfWeek(date: DateKey, weekStartsOn: 0 | 1): DateKey {
  const offset = (dayOfWeek(date) - weekStartsOn + 7) % 7;
  return addDays(date, -offset);
}

/** The seven dates of the week containing `date`, in display order. */
export function weekDates(date: DateKey, weekStartsOn: 0 | 1): DateKey[] {
  const first = startOfWeek(date, weekStartsOn);
  return Array.from({ length: 7 }, (_, index) => addDays(first, index));
}

/** Single-letter labels aligned to the week start: M T W T F S S, or S M T W T F S. */
export function weekdayInitials(weekStartsOn: 0 | 1): string[] {
  return Array.from({ length: 7 }, (_, index) => WEEKDAY_SHORT[(index + weekStartsOn) % 7][0]);
}

export function dayNumber(date: DateKey): number {
  return Number(date.split('-')[2]);
}

export function isFuture(date: DateKey): boolean {
  return date > todayKey();
}

/** "Aug 12 – 18", or "Aug 28 – Sep 3" when the week straddles a month. */
export function formatWeekRange(dates: DateKey[]): string {
  if (dates.length === 0) return '';
  const first = dates[0];
  const last = dates[dates.length - 1];
  const firstMonth = monthName(first);
  const lastMonth = monthName(last);
  return firstMonth === lastMonth
    ? `${firstMonth} ${dayNumber(first)} – ${dayNumber(last)}`
    : `${firstMonth} ${dayNumber(first)} – ${lastMonth} ${dayNumber(last)}`;
}

/** "Thursday, August 14" — spelled out, for the date stepper. */
export function formatFullDate(date: DateKey): string {
  return `${WEEKDAY_LONG[dayOfWeek(date)]}, ${fullMonthName(date)} ${dayNumber(date)}`;
}

/** "Tue, Aug 19" — the compact form, for list rows. */
export function formatDayLabel(date: DateKey): string {
  return `${WEEKDAY_SHORT[dayOfWeek(date)]}, ${monthName(date)} ${dayNumber(date)}`;
}

/** "Aug". */
export function monthName(date: DateKey): string {
  return MONTH_SHORT[Number(date.split('-')[1]) - 1];
}

/** "August". */
export function fullMonthName(date: DateKey): string {
  return MONTH_LONG[Number(date.split('-')[1]) - 1];
}

export function daysBetween(from: DateKey, to: DateKey): number {
  const parse = (value: DateKey) => {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / MS_PER_DAY);
}

/** "3 days ago", "yesterday", "today" — for last-performed lines. */
/**
 * How long ago a backup was exported, for a settings row: "Never", "Today",
 * "3 days ago", "Aug 14". Capitalised, because a row's value starts a line.
 */
export function backupAge(exportedAt: string | null, today: DateKey = todayKey()): string {
  if (exportedAt === null) return 'Never';
  const said = relativeDay(localDateKey(new Date(exportedAt)), today);
  return said.charAt(0).toUpperCase() + said.slice(1);
}

export function relativeDay(date: DateKey, today: DateKey = todayKey()): string {
  const diff = daysBetween(date, today);
  if (diff === 0) return 'today';
  if (diff === 1) return 'yesterday';
  if (diff < 7) return `${diff} days ago`;
  if (diff < 14) return 'last week';
  return `${monthName(date)} ${dayNumber(date)}`;
}
