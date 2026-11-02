import type { CardioSession, HourCategory, Meal, NutritionField, WorkoutSession } from '@/types';

import {
  bodyCsv, cardioCsv, csvDocument, CSV_STYLES, hoursCsv, nutritionCsv, workoutsCsv,
  type CsvHeaders,
} from '../csv';

/**
 * The spreadsheet export. What must not go wrong without anyone noticing: a
 * name with a comma splitting into two columns, a French Excel reading the
 * whole file as one column, a typed name run as a formula, and a day's totals
 * that disagree with Today's.
 */

const HEADERS: CsvHeaders = {
  date: 'Date', startTime: 'Start', activity: 'Activity', movingMinutes: 'Moving time (min)',
  distanceKm: 'Distance (km)', calories: 'Calories (kcal)', speedKmh: 'Speed (km/h)',
  template: 'Template', exercise: 'Exercise', set: 'Set', part: 'Drop', reps: 'Reps',
  weightKg: 'Weight (kg)', note: 'Note', bodyKg: 'Weight (kg)',
};

const BOM = '﻿';

describe('csvDocument', () => {
  test('starts with a byte-order mark and ends each row with CRLF', () => {
    expect(csvDocument([['a', 'b'], [1, 2]], CSV_STYLES.en)).toBe(`${BOM}a,b\r\n1,2\r\n`);
  });

  test('French uses semicolons and a decimal comma, as French spreadsheets expect', () => {
    expect(csvDocument([['Poids'], [82.5]], CSV_STYLES.fr)).toBe(`${BOM}Poids\r\n82,5\r\n`);
  });

  test('quotes a cell holding the separator, a quote or a line break', () => {
    expect(csvDocument([['Oats, milk', 'say "hi"', 'two\nlines']], CSV_STYLES.en))
      .toBe(`${BOM}"Oats, milk","say ""hi""","two\nlines"\r\n`);
  });

  test('a semicolon only needs quoting where it is the separator', () => {
    expect(csvDocument([['a;b']], CSV_STYLES.en)).toBe(`${BOM}a;b\r\n`);
    expect(csvDocument([['a;b']], CSV_STYLES.fr)).toBe(`${BOM}"a;b"\r\n`);
  });

  test('a typed name that looks like a formula is not run as one', () => {
    expect(csvDocument([['=1+1', '+33', '-x', '@SUM']], CSV_STYLES.en))
      .toBe(`${BOM}'=1+1,'+33,'-x,'@SUM\r\n`);
  });

  test('a negative number stays a number', () => {
    expect(csvDocument([[-1.5]], CSV_STYLES.en)).toBe(`${BOM}-1.5\r\n`);
  });

  test('an empty cell is empty, not "null"', () => {
    expect(csvDocument([[null, 'x']], CSV_STYLES.en)).toBe(`${BOM},x\r\n`);
  });

  test('float noise does not reach the file', () => {
    expect(csvDocument([[0.1 + 0.2]], CSV_STYLES.en)).toBe(`${BOM}0.3\r\n`);
  });
});

const STAMP = '2026-08-01T00:00:00.000Z';
const entity = (id: string) => ({ id, createdAt: STAMP, updatedAt: STAMP, deletedAt: null });

describe('hoursCsv', () => {
  const categories = [
    { ...entity('dev'), name: 'Dev', sortOrder: 0 },
    { ...entity('sleep'), name: 'Sleep', sortOrder: 1 },
  ] as HourCategory[];

  test('one row per day, oldest first, one column per category', () => {
    expect(hoursCsv(categories, {
      '2026-10-02': { dev: 4 },
      '2026-10-01': { dev: 2.5, sleep: 7.75 },
    }, HEADERS)).toEqual([
      ['Date', 'Dev', 'Sleep'],
      ['2026-10-01', 2.5, 7.75],
      ['2026-10-02', 4, null],
    ]);
  });
});

describe('nutritionCsv', () => {
  const fields = [
    { ...entity('kcal'), name: 'Kcal', unit: 'kcal', sortOrder: 0 },
    { ...entity('protein'), name: 'Protein', unit: 'g', sortOrder: 1 },
  ] as NutritionField[];
  const meal = (kcal: number, protein: number) =>
    ({ id: 'm', name: 'Meal', description: '', values: { kcal, protein }, items: [] }) as Meal;

  test('a day is its meals plus what was typed in on its own — Today’s total', () => {
    expect(nutritionCsv(fields, { '2026-10-01': [meal(600, 30), meal(900, 40)] }, {
      '2026-10-01': { kcal: 80 },
      '2026-10-03': { protein: 25 },
    }, HEADERS)).toEqual([
      ['Date', 'Kcal (kcal)', 'Protein (g)'],
      ['2026-10-01', 1580, 70],
      ['2026-10-03', null, 25],
    ]);
  });
});

describe('workoutsCsv', () => {
  const session = {
    id: 'w', date: '2026-10-01', templateName: 'Push Day', minutes: 60,
    entries: [{
      id: 'e', exerciseId: 'bench', name: 'Bench press', note: 'felt good',
      sets: [
        { setNumber: 1, reps: 8, weightKg: 60 },
        { setNumber: 2, reps: 8, weightKg: 14 },
        { setNumber: 2, reps: 4, weightKg: 12 },
      ],
    }],
  } as WorkoutSession;

  test('one row per set part, oldest session first, drops numbered within their set', () => {
    expect(workoutsCsv([session], HEADERS)).toEqual([
      ['Date', 'Template', 'Exercise', 'Set', 'Drop', 'Reps', 'Weight (kg)', 'Note'],
      ['2026-10-01', 'Push Day', 'Bench press', 1, 1, 8, 60, 'felt good'],
      ['2026-10-01', 'Push Day', 'Bench press', 2, 1, 8, 14, 'felt good'],
      ['2026-10-01', 'Push Day', 'Bench press', 2, 2, 4, 12, 'felt good'],
    ]);
  });
});

describe('cardioCsv', () => {
  const run = {
    ...entity('r'), cardioTypeId: 'running', sessionDate: '2026-10-27', status: 'completed',
    startedAt: new Date(2026, 9, 27, 7, 10).toISOString(), endedAt: null, title: null,
    durationSeconds: 2580, distanceM: 8290, calories: 676, notes: null,
    targetDistanceM: null, targetDurationSeconds: null, targetCalories: null, targetPaceSPerKm: null,
  } as CardioSession;

  test('date, start, activity, then the figures rounded for reading', () => {
    expect(cardioCsv([run], () => 'Running', HEADERS)).toEqual([
      ['Date', 'Start', 'Activity', 'Moving time (min)', 'Distance (km)', 'Calories (kcal)', 'Speed (km/h)'],
      ['2026-10-27', '07:10', 'Running', 43, 8.29, 676, 11.6],
    ]);
  });
});

describe('bodyCsv', () => {
  test('one row per weigh-in', () => {
    expect(bodyCsv([{ entryDate: '2026-10-01', kg: 81 }], HEADERS)).toEqual([
      ['Date', 'Weight (kg)'],
      ['2026-10-01', 81],
    ]);
  });
});
