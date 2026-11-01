import {
  backupAge as englishBackupAge, dayNumber, dayOfWeek, daysBetween, formatDayLabel,
  formatDayMonth, formatFullDate, formatMonthYear, formatWeekRange, fullMonthName, localDateKey,
  monthInitials as englishMonthInitials, monthName, relativeDay as englishRelativeDay, todayKey,
  weekdayInitials as englishWeekdayInitials,
} from '@/lib';
import type { DateKey } from '@/types';

/**
 * How each language writes a day.
 *
 * Not only different words: French puts the day before the month
 * ("mar. 19 août", not "Tue, Aug 19"), writes months and weekdays in lower
 * case, and calls the first of the month "1er". So each language is a set of
 * functions, not a table of names slotted into one English order.
 *
 * The English set is exactly what the app wrote before it had a second
 * language — it calls the same functions in `lib/dates.ts`.
 */
export interface DateFormats {
  /** "Aug" · "août". */
  monthShort: (date: DateKey) => string;
  /** "August" · "août". */
  monthLong: (date: DateKey) => string;
  /** The week strip's letters, from the first day of the week: S M T… · D L M… */
  weekdayInitials: (weekStartsOn: 0 | 1) => string[];
  /** "Tue, Aug 19" · "mar. 19 août" — list rows. */
  dayLabel: (date: DateKey) => string;
  /** "Thursday, August 14" · "jeudi 14 août" — the date stepper. */
  fullDate: (date: DateKey) => string;
  /** "Aug 12 – 18", "Aug 28 – Sep 3" · "12 – 18 août", "28 août – 3 sept." */
  weekRange: (dates: DateKey[]) => string;
  /** "today", "3 days ago", "Aug 14" · "aujourd'hui", "il y a 3 jours", "14 août". */
  relativeDay: (date: DateKey, today?: DateKey) => string;
  /** The same, capitalised, and "Never" with no backup — a settings row's value. */
  backupAge: (exportedAt: string | null, today?: DateKey) => string;
  /** "Aug 14" · "14 août" — a day's heading on Graphs, a chart's date. */
  dayMonth: (date: DateKey) => string;
  /** "August 2026" · "août 2026" — a month's heading on Graphs. */
  monthYear: (date: DateKey) => string;
  /** The year chart's twelve letters, January first: J F M A… — the same in both. */
  monthInitials: () => string[];
}

export const ENGLISH_DATES: DateFormats = {
  monthShort: monthName,
  monthLong: fullMonthName,
  weekdayInitials: englishWeekdayInitials,
  dayLabel: formatDayLabel,
  fullDate: formatFullDate,
  weekRange: formatWeekRange,
  relativeDay: englishRelativeDay,
  backupAge: englishBackupAge,
  dayMonth: formatDayMonth,
  monthYear: formatMonthYear,
  monthInitials: englishMonthInitials,
};

const FR_MONTH_SHORT = [
  'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
];
const FR_MONTH_LONG = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
/** Sunday first, as `dayOfWeek` counts. */
const FR_WEEKDAY_SHORT = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const FR_WEEKDAY_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const month = (date: DateKey) => Number(date.split('-')[1]) - 1;

/** "1er", then "2", "3"… — French writes the first of the month as an ordinal. */
function frDay(date: DateKey): string {
  const day = dayNumber(date);
  return day === 1 ? '1er' : String(day);
}

/** "19 août". */
function frDayMonth(date: DateKey): string {
  return `${frDay(date)} ${FR_MONTH_SHORT[month(date)]}`;
}

function frRelativeDay(date: DateKey, today: DateKey = todayKey()): string {
  const diff = daysBetween(date, today);
  if (diff === 0) return "aujourd'hui";
  if (diff === 1) return 'hier';
  if (diff < 7) return `il y a ${diff} jours`;
  if (diff < 14) return 'la semaine dernière';
  return frDayMonth(date);
}

export const FRENCH_DATES: DateFormats = {
  monthShort: (date) => FR_MONTH_SHORT[month(date)],
  monthLong: (date) => FR_MONTH_LONG[month(date)],
  weekdayInitials: (weekStartsOn) =>
    Array.from({ length: 7 }, (_, index) =>
      FR_WEEKDAY_LONG[(index + weekStartsOn) % 7][0].toUpperCase()),
  dayLabel: (date) => `${FR_WEEKDAY_SHORT[dayOfWeek(date)]} ${frDayMonth(date)}`,
  fullDate: (date) =>
    `${FR_WEEKDAY_LONG[dayOfWeek(date)]} ${frDay(date)} ${FR_MONTH_LONG[month(date)]}`,
  weekRange: (dates) => {
    if (dates.length === 0) return '';
    const first = dates[0];
    const last = dates[dates.length - 1];
    return month(first) === month(last)
      ? `${frDay(first)} – ${frDayMonth(last)}`
      : `${frDayMonth(first)} – ${frDayMonth(last)}`;
  },
  relativeDay: frRelativeDay,
  backupAge: (exportedAt, today = todayKey()) => {
    if (exportedAt === null) return 'Jamais';
    const said = frRelativeDay(localDateKey(new Date(exportedAt)), today);
    return said.charAt(0).toUpperCase() + said.slice(1);
  },
  dayMonth: frDayMonth,
  // Lower case, as French writes a month on its own: "août 2026".
  monthYear: (date) => `${FR_MONTH_LONG[month(date)]} ${date.slice(0, 4)}`,
  monthInitials: () => FR_MONTH_LONG.map((name) => name[0].toUpperCase()),
};
