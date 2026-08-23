import type { DateKey } from '@/types';

import { todayKey, toDateKey } from './streak';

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
  const initials = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return Array.from({ length: 7 }, (_, index) => initials[(index + weekStartsOn) % 7]);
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
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  const weekday = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
  ][d.getUTCDay()];
  const monthFull = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ][month - 1];
  return `${weekday}, ${monthFull} ${day}`;
}

/** "Tue, Aug 19" — the compact form, for list rows. */
export function formatDayLabel(date: DateKey): string {
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  return `${weekday}, ${monthName(date)} ${day}`;
}

export function monthName(date: DateKey): string {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return months[Number(date.split('-')[1]) - 1];
}

export function daysBetween(from: DateKey, to: DateKey): number {
  const parse = (value: DateKey) => {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / MS_PER_DAY);
}

/** "3 days ago", "yesterday", "today" — for last-performed lines. */
export function relativeDay(date: DateKey, today: DateKey = todayKey()): string {
  const diff = daysBetween(date, today);
  if (diff === 0) return 'today';
  if (diff === 1) return 'yesterday';
  if (diff < 7) return `${diff} days ago`;
  if (diff < 14) return 'last week';
  return `${monthName(date)} ${dayNumber(date)}`;
}
