import type { DateKey, GraphView } from '@/types';

import {
  addDays, dayNumber, formatWeekRange, fullMonthName, monthName, startOfWeek, weekdayInitials,
} from './dates';
import { todayKey } from './streak';

/**
 * What span of calendar a Day / Week / Month / Year view actually covers.
 *
 * This lives beside the rest of the date bucketing rather than in the Home
 * feature, for the reason that file gives: it is the layer where being wrong
 * is silent. Nothing crashes when a year is taken to be twelve days long — the
 * charts simply report the wrong thing, confidently, forever.
 *
 * Every function here takes `today` so it can be tested against a fixed date
 * instead of whatever day the suite happens to run on.
 */

/** The year and month `offset` periods away from the one containing `today`. */
export function monthCursor(offset: number, today: DateKey = todayKey()): {
  year: number;
  month: number;
} {
  const [year, month] = today.split('-').map(Number);
  const total = year * 12 + (month - 1) + offset;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

/** Day 0 of the next month is the last day of this one — leap years included. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Every date in one month, in order. */
export function monthDates(year: number, month: number): DateKey[] {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return Array.from(
    { length: daysInMonth(year, month) },
    (_, index) => `${prefix}${String(index + 1).padStart(2, '0')}`,
  );
}

/**
 * Every calendar date a period covers.
 *
 * The single source of a period's span. Totals sum over these dates and goals
 * sum each of these dates' own goal, which is what makes the four views agree
 * — a year is 365 days in both readings, not 12 of whatever a bar happens to
 * be.
 */
export function periodDates(
  period: GraphView,
  offset: number,
  weekStartsOn: 0 | 1,
  today: DateKey = todayKey(),
): DateKey[] {
  if (period === 'day') return [addDays(today, offset)];
  if (period === 'week') {
    const first = addDays(startOfWeek(today, weekStartsOn), offset * 7);
    return Array.from({ length: 7 }, (_, index) => addDays(first, index));
  }
  if (period === 'month') {
    const { year, month } = monthCursor(offset, today);
    return monthDates(year, month);
  }
  const year = Number(today.slice(0, 4)) + offset;
  return Array.from({ length: 12 }, (_, index) => monthDates(year, index + 1)).flat();
}

/* ------------------------------------------------------------------ words */

/**
 * How a period's heading and its bars are written in one language.
 *
 * The part of a language's `DateFormats` (`src/i18n/dates.ts`) this file and
 * `period-data.ts` need — a screen passes `t.dates`, which fits it. Passed in
 * rather than read here, so these stay pure and tested: French writes "14 août"
 * where English writes "Aug 14", and the week's bars are D L M M J V S. Left
 * out, the words are English, exactly as they always were.
 */
export interface PeriodWords {
  /** "Aug 14" — the day view's heading. */
  dayMonth: (date: DateKey) => string;
  /** "Aug 12 – 18" — the week view's. */
  weekRange: (dates: DateKey[]) => string;
  /** "August 2026" — the month view's. */
  monthYear: (date: DateKey) => string;
  /** A week's bar letters, from its first day: S M T W T F S. */
  weekdayInitials: (weekStartsOn: 0 | 1) => string[];
  /** The year view's twelve bar letters, January first. */
  monthInitials: () => string[];
}

/** 'YYYY-MM-DD' -> "Aug 14". */
export function formatDayMonth(date: DateKey): string {
  return `${monthName(date)} ${dayNumber(date)}`;
}

/** 'YYYY-MM-DD' -> "August 2026". */
export function formatMonthYear(date: DateKey): string {
  return `${fullMonthName(date)} ${date.slice(0, 4)}`;
}

/** J F M A M J J A S O N D — a fresh array, so a caller cannot change the next one. */
export function monthInitials(): string[] {
  return ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
}

export const ENGLISH_PERIOD_WORDS: PeriodWords = {
  dayMonth: formatDayMonth,
  weekRange: formatWeekRange,
  monthYear: formatMonthYear,
  weekdayInitials,
  monthInitials,
};

/** The heading over a period — "Aug 14", "Aug 12 – 18", "August 2026", "2026". */
export function periodLabel(
  period: GraphView,
  dates: DateKey[],
  words: PeriodWords = ENGLISH_PERIOD_WORDS,
): string {
  if (dates.length === 0) return '';
  const first = dates[0];
  if (period === 'day') return words.dayMonth(first);
  if (period === 'week') return words.weekRange(dates);
  if (period === 'month') return words.monthYear(first);
  return first.slice(0, 4);
}
