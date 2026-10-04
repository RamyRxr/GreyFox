#!/usr/bin/env node
/**
 * Builds the app's starting library — the foods and exercises a fresh install
 * opens with — from the two tables in `docs/`.
 *
 *   docs/1000-foods-nutrition.md  →  every food, per 100 g
 *   docs/gym-exercises.md         →  every exercise
 *
 * Writes `src/db/library-data.ts`. Run it whenever either file changes:
 *
 *   npm run make:library
 *
 * **The Markdown files are the source; the TypeScript is output.** Editing the
 * generated file by hand would be undone the next time this runs, so it says
 * so at the top.
 *
 * Columns are found by their header, not by position, so a table can gain or
 * reorder columns without this misreading it. Anything it cannot read — a
 * number that is not a number, a load it does not know — stops the run with
 * the line it was on, rather than shipping a food with a wrong value.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FOODS_FILE = 'docs/1000-foods-nutrition.md';
const EXERCISES_FILE = 'docs/gym-exercises.md';
const OUT_FILE = 'src/db/library-data.ts';

/** The value columns, in the order each food's numbers are written out. */
const FOOD_COLUMNS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar'];

/** How the exercise table's "Load" column maps onto the app's measurement kinds. */
const LOADS = {
  kg: 'weight_reps',
  bodyweight: 'bodyweight',
  'bodyweight + kg': 'bodyweight_plus',
};

/** "No data" in the tables. Different from 0, which is a measured nothing. */
const NO_DATA = new Set(['–', '—', '-', '']);

/** One table row as trimmed cells, or null for anything that is not a row. */
function cells(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) return null;
  return trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, '|').trim());
}

const isRule = (row) => row.every((cell) => /^:?-+:?$/.test(cell));

/** Where each wanted column sits in a header row, or null if it is not that header. */
function columnsOf(row, wanted) {
  const lower = row.map((cell) => cell.toLowerCase());
  const at = {};
  for (const name of wanted) {
    const index = lower.indexOf(name);
    if (index < 0) return null;
    at[name] = index;
  }
  return at;
}

function fail(file, lineNumber, message) {
  throw new Error(`${file}:${lineNumber}: ${message}`);
}

function readFoods() {
  const lines = readFileSync(join(ROOT, FOODS_FILE), 'utf8').split(/\r?\n/);
  const foods = [];
  const seen = new Map();
  const duplicates = [];
  let at = null;

  lines.forEach((line, index) => {
    const row = cells(line);
    if (!row || isRule(row)) return;
    const header = columnsOf(row, ['food', ...FOOD_COLUMNS]);
    if (header) { at = header; return; }
    // Data rows open with their running number; anything else is prose.
    if (!at || !/^\d+$/.test(row[0])) return;

    const name = row[at.food].replace(/\s+/g, ' ').trim();
    if (!name) fail(FOODS_FILE, index + 1, 'a food with no name');

    const values = FOOD_COLUMNS.map((column) => {
      const raw = (row[at[column]] ?? '').replace(/,/g, '');
      if (NO_DATA.has(raw)) return null;
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        fail(FOODS_FILE, index + 1, `"${row[at[column]]}" is not a ${column} value (${name})`);
      }
      return value;
    });

    const key = name.toLowerCase();
    if (seen.has(key)) { duplicates.push(`${name} (lines ${seen.get(key)} and ${index + 1})`); return; }
    seen.set(key, index + 1);
    foods.push([name, ...values]);
  });

  return { foods, duplicates };
}

function readExercises() {
  const lines = readFileSync(join(ROOT, EXERCISES_FILE), 'utf8').split(/\r?\n/);
  const exercises = [];
  const seen = new Set();
  let at = null;

  lines.forEach((line, index) => {
    const row = cells(line);
    if (!row || isRule(row)) return;
    const header = columnsOf(row, ['exercise', 'muscle group', 'load', 'equipment']);
    if (header) { at = header; return; }
    if (!at || !/^\d+$/.test(row[0])) return;

    const name = row[at.exercise].replace(/\s+/g, ' ').trim();
    const group = row[at['muscle group']].trim();
    const load = row[at.load].trim().toLowerCase();
    const equipment = row[at.equipment].trim();
    if (!name || !group) fail(EXERCISES_FILE, index + 1, 'an exercise needs a name and a group');
    const kind = LOADS[load];
    if (!kind) {
      fail(EXERCISES_FILE, index + 1, `unknown load "${row[at.load]}" — use kg, Bodyweight or Bodyweight + kg`);
    }

    const key = name.toLowerCase();
    if (seen.has(key)) fail(EXERCISES_FILE, index + 1, `"${name}" is listed twice`);
    seen.add(key);
    exercises.push({ name, group, kind, equipment: equipment || null });
  });

  return exercises;
}

const { foods, duplicates } = readFoods();
const exercises = readExercises();
if (foods.length === 0) throw new Error(`${FOODS_FILE}: no food rows found`);
if (exercises.length === 0) throw new Error(`${EXERCISES_FILE}: no exercise rows found`);

const foodLines = foods.map((food) => `  ${JSON.stringify(food)},`).join('\n');
const exerciseLines = exercises
  .map((exercise) => `  ${JSON.stringify(exercise)},`)
  .join('\n');

const output = `/*
 * GENERATED by scripts/make-library.mjs — do not edit by hand.
 *
 * Built from ${FOODS_FILE} and ${EXERCISES_FILE}. To change the library, edit
 * those files and run \`npm run make:library\`.
 */
import type { LibraryExercise, LibraryFood } from './library-types';

/** ${foods.length} foods. Each is [name, ${FOOD_COLUMNS.join(', ')}], per 100 g; null is no data. */
export const LIBRARY_FOODS: readonly LibraryFood[] = [
${foodLines}
];

/** ${exercises.length} exercises. */
export const LIBRARY_EXERCISES: readonly LibraryExercise[] = [
${exerciseLines}
];
`;

writeFileSync(join(ROOT, OUT_FILE), output);
console.log(`Wrote ${OUT_FILE}: ${foods.length} foods, ${exercises.length} exercises.`);
if (duplicates.length > 0) {
  console.log(`Skipped ${duplicates.length} repeated food name(s) — the first of each is kept:`);
  for (const duplicate of duplicates) console.log(`  ${duplicate}`);
}
