import type {
  CardioSession, DateKey, HourCategory, Meal, NutritionField, WorkoutSession,
} from '@/types';
import { formatTimeOfDay } from './format';
import type { BodyWeightLog } from './volume';

/**
 * The spreadsheet export: each area of the app as one CSV file.
 *
 * The backup is a database, which is right for restoring and wrong for
 * looking at in Excel or Google Sheets. These are for looking at — one row per
 * day, set or session, the same numbers the screens show.
 *
 * Pure, so the quoting and the totals are tested; writing the file and the
 * share sheet are `features/settings/csv-export.ts`.
 */

export type CsvCell = string | number | null;

/**
 * How a spreadsheet in that language expects a file.
 *
 * A French Excel splits columns on `;` and reads `82,5` as a number — given
 * commas, it puts the whole row in one column. So the style follows the
 * app's language rather than being one fixed format nobody's spreadsheet
 * reads cleanly.
 */
export interface CsvStyle {
  separator: ',' | ';';
  decimal: '.' | ',';
}

export const CSV_STYLES: Record<'en' | 'fr', CsvStyle> = {
  en: { separator: ',', decimal: '.' },
  fr: { separator: ';', decimal: ',' },
};

/** The column titles, in the app's language. */
export interface CsvHeaders {
  date: string;
  startTime: string;
  activity: string;
  movingMinutes: string;
  distanceKm: string;
  calories: string;
  speedKmh: string;
  template: string;
  exercise: string;
  set: string;
  part: string;
  reps: string;
  weightKg: string;
  note: string;
  bodyKg: string;
}

/**
 * A cell a spreadsheet would run as a formula if it began this way.
 *
 * Names are typed by people, and a food called "=HYPERLINK(…)" opened in Excel
 * is a formula, not a name. A leading apostrophe makes it text, which is the
 * standard defence and shows as nothing in the cell. Numbers are left alone:
 * a negative change is a number, not an attack.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

function cellText(cell: CsvCell, style: CsvStyle): string {
  if (cell === null) return '';
  if (typeof cell === 'number') {
    // Rounded past float noise (0.1 + 0.2), never past a real figure.
    return String(Number(cell.toFixed(4))).replace('.', style.decimal);
  }
  const text = FORMULA_START.test(cell) ? `'${cell}` : cell;
  const needsQuotes = text.includes(style.separator) || /["\r\n]/.test(text);
  return needsQuotes ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * The file's text: a byte-order mark, so Excel reads accents as accents,
 * then each row ended with CRLF, as RFC 4180 asks.
 */
export function csvDocument(rows: readonly (readonly CsvCell[])[], style: CsvStyle): string {
  const lines = rows.map((row) => row.map((cell) => cellText(cell, style)).join(style.separator));
  return `﻿${lines.map((line) => `${line}\r\n`).join('')}`;
}

const round = (value: number, decimals: number) => Number(value.toFixed(decimals));
const sortedDates = (dates: Iterable<DateKey>) => [...new Set(dates)].sort();

/** Hours: one row per logged day, one column per category, archived ones included. */
export function hoursCsv(
  categories: readonly HourCategory[],
  entries: Record<DateKey, Record<string, number>>,
  headers: CsvHeaders,
): CsvCell[][] {
  const ordered = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  return [
    [headers.date, ...ordered.map((category) => category.name)],
    ...sortedDates(Object.keys(entries)).map((date) => [
      date,
      ...ordered.map((category) => entries[date]?.[category.id] ?? null),
    ]),
  ];
}

/**
 * Nutrition: one row per day, one column per value, each the day's total —
 * its meals plus what was typed in on its own, the figure Today shows.
 */
export function nutritionCsv(
  fields: readonly NutritionField[],
  meals: Record<DateKey, Meal[]>,
  entries: Record<DateKey, Record<string, number>>,
  headers: CsvHeaders,
): CsvCell[][] {
  const ordered = [...fields].sort((a, b) => a.sortOrder - b.sortOrder);
  const dates = sortedDates([...Object.keys(meals), ...Object.keys(entries)]);
  const rows = dates.map((date) => [
    date,
    ...ordered.map((field) => {
      const fromMeals = (meals[date] ?? []).map((meal) => meal.values[field.id]);
      const direct = entries[date]?.[field.id];
      const parts = [...fromMeals, direct].filter((value): value is number => value !== undefined);
      return parts.length === 0 ? null : round(parts.reduce((total, value) => total + value, 0), 1);
    }),
  ]);
  return [
    [headers.date, ...ordered.map((field) => `${field.name} (${field.unit})`)],
    // A day whose meals held none of these values says nothing.
    ...rows.filter((row) => row.slice(1).some((cell) => cell !== null)),
  ];
}

/**
 * Workouts: one row per set part, oldest session first. A drop set is one
 * set with several parts, so "Set" repeats and "Drop" counts within it.
 */
export function workoutsCsv(sessions: readonly WorkoutSession[], headers: CsvHeaders): CsvCell[][] {
  const rows: CsvCell[][] = [];
  for (const session of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const entry of session.entries) {
      let previousSet = 0;
      let part = 0;
      for (const set of entry.sets) {
        part = set.setNumber === previousSet ? part + 1 : 1;
        previousSet = set.setNumber;
        rows.push([
          session.date, session.templateName, entry.name, set.setNumber, part,
          set.reps, set.weightKg, entry.note || null,
        ]);
      }
    }
  }
  return [
    [headers.date, headers.template, headers.exercise, headers.set, headers.part,
      headers.reps, headers.weightKg, headers.note],
    ...rows,
  ];
}

/** Cardio: one row per session, oldest first, with its speed worked out. */
export function cardioCsv(
  sessions: readonly CardioSession[],
  activityOf: (cardioTypeId: string) => string,
  headers: CsvHeaders,
): CsvCell[][] {
  const ordered = [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  return [
    [headers.date, headers.startTime, headers.activity, headers.movingMinutes,
      headers.distanceKm, headers.calories, headers.speedKmh],
    ...ordered.map((session) => [
      session.sessionDate,
      formatTimeOfDay(session.startedAt),
      activityOf(session.cardioTypeId),
      round(session.durationSeconds / 60, 1),
      round(session.distanceM / 1000, 2),
      session.calories,
      session.durationSeconds > 0
        ? round((session.distanceM / session.durationSeconds) * 3.6, 1)
        : null,
    ]),
  ];
}

/** Body weight: one row per weigh-in. */
export function bodyCsv(weights: readonly BodyWeightLog[], headers: CsvHeaders): CsvCell[][] {
  return [
    [headers.date, headers.bodyKg],
    ...[...weights].sort((a, b) => a.entryDate.localeCompare(b.entryDate))
      .map((entry) => [entry.entryDate, entry.kg]),
  ];
}
