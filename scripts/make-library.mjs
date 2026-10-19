#!/usr/bin/env node
/**
 * Builds the app's starting library — the foods and exercises a fresh install
 * opens with — from the sources in `db/`.
 *
 *   db/200-foods-nutrition.md           →  every food, per 100 g
 *   db/exercises-dataset/exercises.json →  every exercise, with its pictures
 *
 * Writes `src/db/library-data.ts`, `src/db/library-images.ts` and
 * `src/db/library-image-keys.json`. Run it whenever a source changes:
 *
 *   npm run make:library
 *
 * **The sources are the source; the TypeScript is output.** Editing a
 * generated file by hand would be undone the next time this runs, so each
 * says so at the top.
 *
 * Columns are found by their header, not by position, so a table can gain or
 * reorder columns without this misreading it. Anything it cannot read — a
 * number that is not a number, a load it does not know — stops the run with
 * the line it was on, rather than shipping a food with a wrong value.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FOODS_FILE = 'db/200-foods-nutrition.md';
const DATASET_DIR = 'db/exercises-dataset';
const EXERCISES_FILE = `${DATASET_DIR}/exercises.json`;
const OUT_FILE = 'src/db/library-data.ts';
const IMAGES_FILE = 'src/db/library-images.ts';
const IMAGE_KEYS_FILE = 'src/db/library-image-keys.json';

/** The value columns, in the order each food's numbers are written out. */
const FOOD_COLUMNS = ['kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar'];

/**
 * The order exercise groups appear in: the seven a fresh install has, then
 * the four the library adds. Exercises are written group by group, so the
 * groups are created in this order too.
 */
const GROUP_ORDER = [
  'Chest', 'Back', 'Biceps', 'Triceps', 'Shoulders', 'Forearms', 'Legs',
  'Core', 'Full body', 'Stretching', 'Cardio',
];

/** The dataset's body parts, as the app's groups. Upper arms are split below. */
const BODY_PART_GROUPS = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  lower_arms: 'Forearms',
  upper_legs: 'Legs',
  lower_legs: 'Legs',
  core: 'Core',
  full_body: 'Full body',
};

/** Movement families whose "Weighted" version is body weight plus a belt or vest. */
const WEIGHTED_BODYWEIGHT_FAMILIES = new Set(['pull-up', 'chin-up', 'dips', 'push-up']);

/** Equipment whose name is not just its slug with spaces. */
const EQUIPMENT_NAMES = {
  ez_bar: 'EZ bar',
  pull_up_bar: 'Pull-up bar',
  assisted_pullup_machine: 'Assisted pull-up machine',
  glute_ham_developer: 'Glute-ham developer',
  plyo_box: 'Plyo box',
  ski_erg: 'SkiErg',
  trap_bar: 'Trap bar',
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

/** A dataset picture's path (`images/flat/x.webp`) as its key (`flat/x`). */
function imageKey(path) {
  return path.replace(/^images\//, '').replace(/\.webp$/, '');
}

function groupOf(exercise) {
  if (exercise.category === 'stretching') return 'Stretching';
  if (exercise.category === 'cardio') return 'Cardio';
  if (exercise.body_part === 'upper_arms') {
    return exercise.primary_muscles.includes('triceps_brachii') ? 'Triceps' : 'Biceps';
  }
  const group = BODY_PART_GROUPS[exercise.body_part];
  if (!group) fail(EXERCISES_FILE, 0, `${exercise.id}: unknown body part "${exercise.body_part}"`);
  return group;
}

/**
 * How a set of it is measured. Stretches and cardio carry no load worth
 * weighing, so they are counted like any bodyweight move — the way the app
 * has always logged a dead hang.
 */
function kindOf(exercise) {
  if (exercise.category === 'stretching' || exercise.category === 'cardio') return 'bodyweight';
  if (/^weighted\b/i.test(exercise.name_en) && WEIGHTED_BODYWEIGHT_FAMILIES.has(exercise.variation_group)) {
    return 'bodyweight_plus';
  }
  return exercise.is_bodyweight ? 'bodyweight' : 'weight_reps';
}

function equipmentOf(exercise) {
  if (!exercise.equipment) return null;
  const named = EQUIPMENT_NAMES[exercise.equipment];
  if (named) return named;
  const words = exercise.equipment.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * "How to do it", one point per line — the exercise page shows each line as a
 * point. The summary first, then the steps in order, then the form tips.
 */
function descriptionOf(exercise) {
  const clean = (line) => line.replace(/\s+/g, ' ').trim();
  const steps = exercise.instructions_en.map(clean).filter(Boolean);
  const tips = (exercise.tips_en ?? []).map(clean).filter(Boolean);
  return [
    clean(exercise.description_en ?? ''),
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    ...tips.map((tip) => `Tip: ${tip}`),
  ].filter((line) => line.length > 0).join('\n');
}

/**
 * Its pictures, in the order they show: the start and end of the movement
 * (or the one pose a stretch has), then one picture of each muscle it works
 * most. A muscle the dataset has no picture of is left out; the body map on
 * the exercise page still shows it.
 */
function imagesOf(exercise) {
  const flat = exercise.images?.flat ?? {};
  const poses = flat.main ? [flat.main] : [flat.start, flat.peak];
  for (const path of poses) {
    if (!path || !existsSync(join(ROOT, DATASET_DIR, path))) {
      fail(EXERCISES_FILE, 0, `${exercise.id}: missing picture ${path}`);
    }
  }
  const muscles = exercise.primary_muscles
    .map((slug) => `images/muscles/${slug.replace(/_/g, '-')}.webp`)
    .filter((path) => existsSync(join(ROOT, DATASET_DIR, path)));
  return [...poses, ...muscles].map(imageKey);
}

function readExercises() {
  const dataset = JSON.parse(readFileSync(join(ROOT, EXERCISES_FILE), 'utf8'));
  const seen = new Set();
  const exercises = dataset.exercises.map((exercise) => {
    const name = exercise.name_en.replace(/\s+/g, ' ').trim();
    if (!name) fail(EXERCISES_FILE, 0, `${exercise.id}: no English name`);
    const key = name.toLowerCase();
    if (seen.has(key)) fail(EXERCISES_FILE, 0, `"${name}" is listed twice`);
    seen.add(key);
    return {
      name,
      group: groupOf(exercise),
      kind: kindOf(exercise),
      equipment: equipmentOf(exercise),
      description: descriptionOf(exercise),
      images: imagesOf(exercise),
      primary: exercise.primary_muscles,
      secondary: exercise.secondary_muscles ?? [],
    };
  });
  return exercises.sort((a, b) =>
    GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.name.localeCompare(b.name, 'en'));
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

/** ${exercises.length} exercises, group by group. */
export const LIBRARY_EXERCISES: readonly LibraryExercise[] = [
${exerciseLines}
];
`;

writeFileSync(join(ROOT, OUT_FILE), output);
console.log(`Wrote ${OUT_FILE}: ${foods.length} foods, ${exercises.length} exercises.`);

/*
  The pictures, two ways — one per platform.

  Android: `library-image-keys.json`, the keys alone. The config plugin
  `plugins/with-library-images.js` copies exactly these pictures into the APK
  at build time, and the app reads them from there by address. They are not
  `require`d, because every `require`d picture is an asset of every EAS
  update, and an update may carry at most 1,000 — the library alone is more.

  iOS, until its own pass: `library-images.ts`, one `require` per picture,
  as Android used to be.

  Only the pictures some exercise uses are listed, so nothing unused ships.
*/
const keys = [...new Set(exercises.flatMap((exercise) => exercise.images))].sort();
const imageLines = keys
  .map((key) => `  ${JSON.stringify(key)}: require('../../${DATASET_DIR}/images/${key}.webp'),`)
  .join('\n');
writeFileSync(join(ROOT, IMAGES_FILE), `/*
 * GENERATED by scripts/make-library.mjs — do not edit by hand.
 *
 * Every picture the starting exercises use, by key, from ${DATASET_DIR}/images.
 * An exercise's media stores "library:<key>" for these — see lib/library-media.ts.
 */

/** ${keys.length} pictures. */
export const LIBRARY_IMAGES: Readonly<Record<string, number>> = {
${imageLines}
};
`);
console.log(`Wrote ${IMAGES_FILE}: ${keys.length} pictures.`);
writeFileSync(join(ROOT, IMAGE_KEYS_FILE), `${JSON.stringify(keys, null, 1)}\n`);
console.log(`Wrote ${IMAGE_KEYS_FILE}: ${keys.length} keys.`);
if (duplicates.length > 0) {
  console.log(`Skipped ${duplicates.length} repeated food name(s) — the first of each is kept:`);
  for (const duplicate of duplicates) console.log(`  ${duplicate}`);
}
