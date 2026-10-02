/**
 * Writes a GreyFox backup full of believable data, for testing on a phone
 * without typing eight weeks of it in by hand — and for screenshots.
 *
 *   node scripts/make-test-data.mjs
 *   node scripts/make-test-data.mjs --end 2026-10-02 --weeks 8 --out greyfox-test-data.db
 *
 * Then on the phone: Settings → Backup → Import backup, pick the file, and
 * close and reopen the app. **It replaces everything the app holds**, like any
 * restore.
 *
 * ## Why it is built from the migrations
 *
 * The schema is not written out here. The file is created by running every
 * migration in `drizzle/` in order, exactly as a phone does, and recording them
 * in `__drizzle_migrations` the way Drizzle does — the journal's timestamp and
 * an empty hash. So the app opens it as a database that is already up to date,
 * and a new migration added later is picked up by running this again. The
 * name-copy triggers from `0012` fill every `…_name` column on insert, as they
 * do on the phone.
 *
 * Values come from a seeded random generator, so the same arguments give the
 * same data. Ids are fresh UUIDs each run.
 *
 * Needs only Node (22.5 or newer, for `node:sqlite`). The output ends in `.db`,
 * which `.gitignore` already keeps out of git.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DRIZZLE = join(ROOT, 'drizzle');

/* --------------------------------------------------------------- arguments */

function argument(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function localToday() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const END = argument('end', localToday());
const WEEKS = Number(argument('weeks', '8'));
const OUT = join(ROOT, argument('out', 'greyfox-test-data.db'));
/** The phone's offset from UTC, for the times of day sessions start at. */
const UTC_OFFSET = argument('offset', '+01:00');

if (!/^\d{4}-\d{2}-\d{2}$/.test(END)) throw new Error(`--end must be YYYY-MM-DD, not ${END}`);

/* ------------------------------------------------------------------ helpers */

/** Mulberry32: small, seeded, and good enough to make data look lived-in. */
let seed = 20261002;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (low, high) => low + random() * (high - low);
const chance = (p) => random() < p;
const pick = (list) => list[Math.floor(random() * list.length)];
const round = (value, step) => Math.round(value / step) * step;

function addDays(date, days) {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}
/** 0 = Sunday … 6 = Saturday, read off the calendar date itself. */
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
/** A local wall-clock time on `date`, as the ISO UTC instant every timestamp column holds. */
const at = (date, time) => new Date(`${date}T${time}${UTC_OFFSET}`).toISOString();

const START = addDays(END, -(WEEKS * 7 - 1));
const DATES = Array.from({ length: WEEKS * 7 }, (_, index) => addDays(START, index));
const STAMP = at(START, '08:00:00');
const entity = (stamp = STAMP) => ({
  id: randomUUID(), created_at: stamp, updated_at: stamp, deleted_at: null,
});

/* ----------------------------------------------------------- the database */

if (existsSync(OUT)) rmSync(OUT);
const db = new DatabaseSync(OUT);

const migrationFiles = readdirSync(DRIZZLE).filter((name) => name.endsWith('.sql')).sort();
for (const file of migrationFiles) {
  const statements = readFileSync(join(DRIZZLE, file), 'utf8')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter(Boolean);
  for (const statement of statements) db.exec(statement);
}

const journal = JSON.parse(readFileSync(join(DRIZZLE, 'meta', '_journal.json'), 'utf8'));
if (journal.entries.length !== migrationFiles.length) {
  throw new Error('drizzle/ and its journal disagree about how many migrations there are.');
}
// The table exactly as Drizzle's migrator creates it on the phone.
db.exec(`CREATE TABLE "__drizzle_migrations" (
				id SERIAL PRIMARY KEY,
				hash text NOT NULL,
				created_at numeric
			)`);
const recordMigration = db.prepare('INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)');
for (const entry of journal.entries) recordMigration.run('', entry.when);

/** Inserts one row from an object of column → value. Statements are reused per shape. */
const statements = new Map();
function insert(table, row) {
  const columns = Object.keys(row);
  const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
  if (!statements.has(sql)) statements.set(sql, db.prepare(sql));
  statements.get(sql).run(...columns.map((column) => {
    const value = row[column];
    return typeof value === 'boolean' ? (value ? 1 : 0) : value;
  }));
  return row.id;
}

db.exec('BEGIN');

/* --------------------------------------------------------------- settings */

insert('settings', {
  ...entity(),
  theme: 'dark', language: 'English', start_of_week: 1, default_graph_view: 'week',
  todo_mode: 'simple', show_hour_targets: true, rest_timer_seconds: 90, height_m: 1.8,
  seeded_at: STAMP, last_backup_at: null, reminder_enabled: false, reminder_minutes: 20 * 60,
});

/* ------------------------------------------------------------------ hours */

const PALETTE = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181'];
const category = {};
['Dev', 'Gym', 'Sleep', 'French'].forEach((name, index) => {
  category[name] = insert('hour_categories', {
    ...entity(), name, color: PALETTE[index === 3 ? 4 : index],
    show_on_graph: true, show_target_on_graph: true, sort_order: index, archived_at: null,
  });
});

// Goals as a history: Dev went from 3 h to 4 h a day three weeks ago.
const goals = [
  ['Dev', START, 3], ['Dev', addDays(END, -20), 4], ['Gym', START, 1.25],
  ['Sleep', START, 8], ['French', START, 0.75],
];
for (const [name, from, value] of goals) {
  insert('hour_category_targets', {
    ...entity(at(from, '08:00:00')), category_id: category[name], effective_from: from, value,
  });
}

/* -------------------------------------------------------------- nutrition */

const field = {};
[['Kcal', 'kcal'], ['Protein', 'g'], ['Carbs', 'g'], ['Fat', 'g']].forEach(([name, unit], index) => {
  field[name] = insert('nutrition_fields', {
    ...entity(), name, unit, color: PALETTE[index], show_on_graph: true,
    show_target_on_graph: true, show_on_today: true, sort_order: index, archived_at: null,
  });
});
for (const [name, value] of [['Kcal', 2500], ['Protein', 160], ['Carbs', 280], ['Fat', 80]]) {
  insert('nutrition_field_targets', {
    ...entity(), field_id: field[name], effective_from: START, value,
  });
}

// Per 100 g, as a label writes it: kcal, protein, carbs, fat.
const FOODS = [
  ['Oats', 389, 16.9, 66.3, 6.9, 'Rolled, dry weight'],
  ['Whole milk', 61, 3.2, 4.8, 3.3, null],
  ['Banana', 89, 1.1, 22.8, 0.3, 'Peeled'],
  ['Eggs', 143, 12.6, 0.7, 9.5, 'About 55 g each without the shell'],
  ['Chicken breast', 165, 31, 0, 3.6, 'Cooked weight'],
  ['White rice', 130, 2.7, 28.2, 0.3, 'Cooked weight'],
  ['Greek yogurt 0%', 59, 10.3, 3.6, 0.4, null],
  ['Peanut butter', 588, 25, 20, 50, 'Smooth, no added sugar'],
  ['Wholemeal bread', 247, 13, 41, 3.4, null],
  ['Olive oil', 884, 0, 0, 100, null],
  ['Salmon fillet', 208, 20, 0, 13, null],
  ['Broccoli', 34, 2.8, 6.6, 0.4, null],
  ['Pasta', 158, 5.8, 31, 0.9, 'Cooked weight'],
  ['Beef mince 5%', 137, 21, 0, 5, 'Raw weight'],
  ['Apple', 52, 0.3, 14, 0.2, null],
  ['Almonds', 579, 21, 22, 50, null],
  ['Whey protein', 400, 80, 8, 6, 'Vanilla'],
  ['Lentils', 116, 9, 20, 0.4, 'Cooked weight'],
  ['Tuna', 116, 26, 0, 1, 'Canned in water, drained'],
  ['Dates', 282, 2.5, 75, 0.4, 'Pitted'],
];
const food = {};
for (const [name, kcal, protein, carbs, fat, note] of FOODS) {
  food[name] = insert('foods', { ...entity(), name, image_uri: null, note });
  for (const [fieldName, value] of [['Kcal', kcal], ['Protein', protein], ['Carbs', carbs], ['Fat', fat]]) {
    insert('food_nutrition', { ...entity(), food_id: food[name], field_id: field[fieldName], per_100g: value });
  }
}

const SAVED_MEALS = {
  'Oat breakfast': [['Oats', 80], ['Whole milk', 250], ['Banana', 120], ['Peanut butter', 15]],
  'Chicken & rice': [['Chicken breast', 200], ['White rice', 250], ['Broccoli', 150], ['Olive oil', 10]],
  'Post-workout shake': [['Whey protein', 35], ['Whole milk', 300], ['Banana', 110]],
  'Salmon pasta': [['Salmon fillet', 160], ['Pasta', 220], ['Broccoli', 100], ['Olive oil', 8]],
  'Eggs on toast': [['Eggs', 165], ['Wholemeal bread', 80], ['Olive oil', 5]],
  'Yogurt bowl': [['Greek yogurt 0%', 250], ['Almonds', 25], ['Apple', 150], ['Dates', 30]],
};
const savedMeal = {};
for (const [name, items] of Object.entries(SAVED_MEALS)) {
  savedMeal[name] = insert('saved_meals', { ...entity(), name });
  items.forEach(([foodName, grams], index) => {
    insert('saved_meal_items', {
      ...entity(), saved_meal_id: savedMeal[name], food_id: food[foodName], grams, sort_order: index,
    });
  });
}

/* -------------------------------------------------------------------- gym */

const group = {};
['Chest', 'Back', 'Biceps', 'Triceps', 'Shoulders', 'Forearms', 'Legs'].forEach((name, index) => {
  group[name] = insert('muscle_groups', { ...entity(), name, sort_order: index });
});
for (const [id, name, hint] of [
  ['weight_reps', 'kg', 'Barbell, dumbbell, machine'],
  ['bodyweight', 'Bodyweight', 'Push-ups, pull-ups'],
  ['bodyweight_plus', 'Bodyweight + kg', 'Weighted dips or pull-ups'],
]) {
  insert('measurement_options', { ...entity(), id, name, hint, basis: id, built_in: true });
}

// name, group, equipment, how it is measured, the load it starts at, cues.
const EXERCISES = [
  ['Bench press', 'Chest', 'Barbell', 'weight_reps', 60, 'Shoulder blades pinned, bar to the lower chest, feet planted.'],
  ['Incline dumbbell press', 'Chest', 'Dumbbells', 'weight_reps', 40, 'Bench at 30°. Weight is both dumbbells together.'],
  ['Cable fly', 'Chest', 'Cable at chest height', 'weight_reps', 20, null],
  ['Push-up', 'Chest', null, 'bodyweight', 0, 'Body in one line; chest to a fist above the floor.'],
  ['Pull-up', 'Back', 'Pull-up bar', 'bodyweight', 0, 'Dead hang to chin over the bar, no kipping.'],
  ['Barbell row', 'Back', 'Barbell', 'weight_reps', 55, 'Torso near parallel, pull to the belly button.'],
  ['Lat pulldown', 'Back', 'Cable machine', 'weight_reps', 50, null],
  ['Barbell curl', 'Biceps', 'EZ bar', 'weight_reps', 25, 'Elbows stay at your sides.'],
  ['Hammer curl', 'Biceps', 'Dumbbells', 'weight_reps', 24, null],
  ['Weighted dip', 'Triceps', 'Dip belt', 'bodyweight_plus', 5, 'Weight is what hangs from the belt.'],
  ['Rope pushdown', 'Triceps', 'Cable with rope', 'weight_reps', 22, 'Spread the rope at the bottom.'],
  ['Overhead press', 'Shoulders', 'Barbell', 'weight_reps', 37.5, 'Glutes tight, bar straight up past the face.'],
  ['Lateral raise', 'Shoulders', 'Dumbbells', 'weight_reps', 16, 'Lead with the elbows, stop at shoulder height.'],
  ['Wrist curl', 'Forearms', 'Dumbbell', 'weight_reps', 10, null],
  ['Back squat', 'Legs', 'Barbell', 'weight_reps', 80, 'Brace, sit between the heels, knees track the toes.'],
  ['Romanian deadlift', 'Legs', 'Barbell', 'weight_reps', 70, 'Soft knees, push the hips back, bar close to the legs.'],
  ['Leg press', 'Legs', 'Leg press machine', 'weight_reps', 140, null],
  ['Walking lunge', 'Legs', 'Dumbbells', 'weight_reps', 24, 'Weight is both dumbbells together.'],
  ['Calf raise', 'Legs', 'Calf machine', 'weight_reps', 60, 'Full stretch at the bottom, pause at the top.'],
];
const exercise = {};
for (const [name, groupName, equipment, kind, , description] of EXERCISES) {
  exercise[name] = insert('exercises', {
    ...entity(), name, muscle_group_id: group[groupName], description, equipment,
    measurement_kind: kind, archived_at: null,
  });
}
const exerciseInfo = Object.fromEntries(EXERCISES.map((row) => [row[0], { kind: row[3], start: row[4] }]));

const TEMPLATES = [
  ['Push Day', 'Chest, shoulders and triceps. Heavy press first.', 120, 60,
    ['Bench press', 'Incline dumbbell press', 'Overhead press', 'Lateral raise', 'Weighted dip', 'Rope pushdown']],
  ['Pull Day', 'Back and biceps. Pull-ups while fresh.', 90, 55,
    ['Pull-up', 'Barbell row', 'Lat pulldown', 'Barbell curl', 'Hammer curl']],
  ['Leg Day', 'Squat, hinge, then accessories.', 150, 70,
    ['Back squat', 'Romanian deadlift', 'Leg press', 'Walking lunge', 'Calf raise']],
];
const template = {};
TEMPLATES.forEach(([name, description, restSeconds, plannedMinutes, list], index) => {
  template[name] = insert('workout_templates', {
    ...entity(), name, description, rest_seconds: restSeconds, planned_minutes: plannedMinutes,
    sort_order: index, archived_at: null,
  });
  list.forEach((exerciseName, order) => {
    insert('workout_template_exercises', {
      ...entity(), template_id: template[name], exercise_id: exercise[exerciseName], sort_order: order,
    });
  });
});

/* ----------------------------------------------------------- body weight */

const weightOn = {};
DATES.forEach((date, index) => {
  // 82.6 kg drifting down to about 81, with day-to-day noise.
  weightOn[date] = round(82.6 - (1.6 * index) / DATES.length + between(-0.35, 0.35), 0.1);
  if (index % 2 === 0 || index === DATES.length - 1) {
    insert('body_weights', { ...entity(at(date, '07:30:00')), entry_date: date, kg: weightOn[date] });
  }
});

/* --------------------------------------------------------------- cardio */

const cardioType = {};
[
  ['Walking', 'walking', 'Easy pace on flat ground', null, 3],
  ['Running', 'running', 'Road or track, flat ground', 15000, null],
  ['Trail running', 'trail', 'Rough ground: forest, rocks, sand, hills', null, null],
  ['Cycling', 'cycling', 'Bike rides, road or path', null, null],
].forEach(([name, kind, description, distanceGoal, sessionGoal], index) => {
  cardioType[name] = {
    kind,
    id: insert('cardio_types', {
      ...entity(), name, description, kind, is_default: true,
      weekly_distance_goal_m: distanceGoal, weekly_session_goal: sessionGoal,
      sort_order: index, archived_at: null,
    }),
  };
});

/* --------------------------------------------------------- the days */

// Three days nothing at all was logged — a streak has to be able to break.
// On three different weekdays, so no one template quietly loses its sessions.
const skipped = new Set([addDays(END, -47), addDays(END, -30), addDays(END, -18)]);
const isToday = (date) => date === END;

const TODO_TEXTS = [
  'Ship the backup screen', 'French: chapter 4 exercises', 'Meal prep for the week',
  'Call the bank', 'Stretch for 10 minutes', 'Read 20 pages', 'Fix the bike brakes',
  'Book a dentist appointment', 'Review the week in Graphs', 'Buy oats and eggs',
  'Answer emails', 'Push the gym template changes', 'Clean the kitchen', 'Plan Sunday ride',
];

const sessionPlan = { 1: 'Push Day', 3: 'Pull Day', 5: 'Leg Day' }; // Mon, Wed, Fri
let workoutsDone = 0;

for (const date of DATES) {
  if (skipped.has(date)) continue;
  const day = weekday(date);
  const weekend = day === 0 || day === 6;
  const index = DATES.indexOf(date);

  /* Gym, first: the Gym hours follow from how long the session took. */
  let gymMinutes = 0;
  const plannedTemplate = sessionPlan[day];
  // Every planned day is trained; the missed sessions are the empty days above.
  if (plannedTemplate) {
    gymMinutes = Math.round(between(48, 74));
    const finished = at(date, '19:30:00');
    const workoutId = insert('workouts', {
      ...entity(finished), workout_date: date, template_id: template[plannedTemplate],
      notes: null, finished_at: finished, minutes: gymMinutes,
    });
    workoutsDone += 1;
    const list = TEMPLATES.find((row) => row[0] === plannedTemplate)[4];
    // Progress: +2.5 kg on the big lifts every two weeks, less on the small ones.
    const fortnights = Math.floor(index / 14);
    list.forEach((exerciseName, order) => {
      const { kind, start } = exerciseInfo[exerciseName];
      const workoutExerciseId = insert('workout_exercises', {
        ...entity(finished), workout_id: workoutId, exercise_id: exercise[exerciseName],
        sort_order: order, note: order === 0 && chance(0.25) ? 'Felt strong today' : null,
      });
      const step = start >= 50 ? 2.5 : start >= 20 ? 1 : 0.5;
      const load = kind === 'bodyweight' ? 0 : start + fortnights * step;
      const sets = order < 2 ? 4 : 3;
      for (let set = 1; set <= sets; set += 1) {
        const reps = kind === 'bodyweight'
          ? Math.round(between(7, 12) + fortnights * 0.5)
          : Math.round(between(order < 2 ? 5 : 8, order < 2 ? 8 : 12));
        insert('workout_sets', {
          ...entity(finished), workout_exercise_id: workoutExerciseId, set_number: set,
          part_number: 1, reps, weight_kg: load,
        });
        // A drop set on the last set of the isolation work, now and then.
        if (set === sets && order >= 3 && kind === 'weight_reps' && chance(0.35)) {
          insert('workout_sets', {
            ...entity(finished), workout_exercise_id: workoutExerciseId, set_number: set,
            part_number: 2, reps: Math.round(between(4, 7)), weight_kg: round(load * 0.75, 0.5),
          });
        }
      }
    });
  }

  /* Hours. Today is half-logged: the evening has not happened yet. */
  const hours = {
    Sleep: round(between(6.2, 8.4), 0.25),
    Dev: weekend ? (chance(0.5) ? round(between(0.5, 2), 0.25) : 0) : round(between(3, 6.5), 0.25),
    French: chance(0.55) ? round(between(0.5, 1.25), 0.25) : 0,
    Gym: gymMinutes > 0 ? round(gymMinutes / 60, 0.25) : 0,
  };
  if (isToday(date)) { hours.Dev = 2.5; hours.French = 0; }
  for (const [name, value] of Object.entries(hours)) {
    if (value <= 0) continue;
    insert('hour_entries', {
      ...entity(at(date, '21:00:00')), category_id: category[name], entry_date: date, hours: value,
    });
  }

  /* Meals: copies of the saved ones with real-life portions, as Today logs them. */
  const plan = [
    ['Breakfast', pick(['Oat breakfast', 'Oat breakfast', 'Eggs on toast'])],
    ['Lunch', pick(['Chicken & rice', 'Chicken & rice', 'Salmon pasta'])],
    ['Dinner', pick(['Salmon pasta', 'Chicken & rice', 'Eggs on toast'])],
  ];
  if (gymMinutes > 0) plan.push(['After training', 'Post-workout shake']);
  if (chance(0.5)) plan.push(['Snack', 'Yogurt bowl']);
  const meals = isToday(date) ? plan.slice(0, 2) : plan;
  meals.forEach(([mealName, recipe], order) => {
    const time = ['08:00:00', '13:00:00', '20:00:00', '20:30:00', '16:30:00'][order];
    const mealId = insert('meals', {
      ...entity(at(date, time)), entry_date: date, name: mealName, description: recipe,
    });
    for (const [foodName, grams] of SAVED_MEALS[recipe]) {
      insert('meal_items', {
        ...entity(at(date, time)), meal_id: mealId, food_id: food[foodName],
        grams: round(grams * between(0.85, 1.15), 5),
      });
    }
  });

  /* Cardio. */
  // Runs on Tuesday and Saturday, a trail loop instead every third Saturday,
  // walks on Thursday, and Sunday a ride every other week and a walk otherwise.
  const week = Math.floor(index / 7);
  const cardio = [];
  if (day === 2) cardio.push('Running');
  if (day === 6) cardio.push(week % 3 === 1 ? 'Trail running' : 'Running');
  if (day === 4 && chance(0.8)) cardio.push('Walking');
  if (day === 0) cardio.push(week % 2 === 0 ? 'Cycling' : 'Walking');
  for (const name of cardio) recordSession(date, name);

  /* Todos, for the last two weeks. */
  if (index >= DATES.length - 14) {
    const count = isToday(date) ? 4 : Math.round(between(2, 4));
    for (let order = 0; order < count; order += 1) {
      insert('todos', {
        ...entity(at(date, '09:00:00')), entry_date: date, text: pick(TODO_TEXTS),
        done: isToday(date) ? order === 0 : chance(0.8), quadrant: null, sort_order: order,
      });
    }
  }
}

/* ------------------------------------------------------------------ pins */

[
  ['food', food['Oats']], ['food', food['Chicken breast']], ['savedMeal', savedMeal['Oat breakfast']],
  ['exercise', exercise['Bench press']], ['exercise', exercise['Back squat']],
  ['template', template['Push Day']],
].forEach(([kind, itemId], index) => {
  insert('pins', { ...entity(), kind, item_id: itemId, sort_order: index });
});

db.exec('COMMIT');
db.exec('VACUUM');
db.close();

/* ------------------------------------------------------ cardio sessions */

/**
 * One recorded session with a route: a loop of believable shape around a park,
 * sampled every few seconds, so the map, the splits and the charts have
 * something real to draw. The distance stored is the one the points add up to.
 */
function recordSession(date, typeName) {
  const { id: typeId, kind } = cardioType[typeName];
  const profile = {
    Walking: { km: [3, 5.5], kmh: [4.6, 5.6], time: '18:15:00', title: 'Evening walk' },
    Running: { km: [4.5, 8.5], kmh: [9.6, 11.6], time: '07:10:00', title: 'Morning run' },
    'Trail running': { km: [7, 10], kmh: [7.8, 9.2], time: '08:30:00', title: 'Trail loop' },
    Cycling: { km: [20, 32], kmh: [21, 26], time: '09:00:00', title: 'Sunday ride' },
  }[typeName];

  const targetKm = between(...profile.km);
  const kmh = between(...profile.kmh);
  const hilly = kind === 'trail';
  const centre = kind === 'cycling' ? [51.5007, -0.1246] : [51.5073, -0.1657];
  const route = loop(centre, targetKm * 1000, hilly);

  const started = new Date(at(date, profile.time)).getTime();
  // One session in four pauses once, part-way: a new segment, no line across the gap.
  const pauseAt = chance(0.25) ? targetKm * 1000 * between(0.35, 0.65) : null;
  const pauseSeconds = Math.round(between(60, 240));

  const points = [];
  let travelled = 0;
  let moving = 0;
  let segment = 0;
  let paused = false;
  while (travelled < route.length) {
    const speed = (kmh / 3.6) * between(0.85, 1.15) * (hilly ? 1 - 0.25 * route.slopeAt(travelled) : 1);
    const dt = 5;
    travelled = Math.min(route.length, travelled + speed * dt);
    moving += dt;
    if (pauseAt !== null && !paused && travelled >= pauseAt) { paused = true; segment = 1; }
    const [latitude, longitude, altitude] = route.at(travelled);
    points.push({
      wall: started + (moving + (segment === 1 ? pauseSeconds : 0)) * 1000,
      latitude, longitude, altitude, speed, moving, segment,
      accuracy: round(between(3, 9), 0.1),
    });
  }

  let distance = 0;
  for (let i = 1; i < points.length; i += 1) {
    if (points[i].segment !== points[i - 1].segment) continue;
    distance += haversine(points[i - 1], points[i]);
  }
  const duration = Math.round(points[points.length - 1].moving);
  const met = { walking: 0.7 * kmh, running: 1.0 * kmh, trail: 1.15 * kmh, cycling: 0.32 * kmh }[kind];
  const calories = Math.round(met * weightOn[date] * (duration / 3600));
  const target = typeName === 'Running' && chance(0.5)
    ? { target_distance_m: 5000 } : typeName === 'Walking' && chance(0.3)
      ? { target_duration_seconds: 2400 } : {};

  const ended = new Date(points[points.length - 1].wall).toISOString();
  const sessionId = insert('cardio_sessions', {
    ...entity(ended),
    cardio_type_id: typeId, session_date: date, status: 'completed',
    started_at: new Date(started).toISOString(), ended_at: ended, title: profile.title,
    duration_seconds: duration, distance_m: Math.round(distance * 10) / 10, calories,
    notes: null, target_distance_m: null, target_duration_seconds: null,
    target_calories: null, target_pace_s_per_km: null, ...target,
  });
  for (const point of points) {
    insert('cardio_track_points', {
      ...entity(ended), session_id: sessionId, recorded_at: new Date(point.wall).toISOString(),
      latitude: point.latitude, longitude: point.longitude,
      altitude_m: Math.round(point.altitude * 10) / 10, accuracy_m: point.accuracy,
      speed_mps: Math.round(point.speed * 100) / 100, moving_seconds: point.moving,
      segment: point.segment,
    });
  }
}

/** A closed, wobbly loop of `metres` around `centre`, walkable by distance. */
function loop([lat, lng], metres, hilly) {
  const phase = [between(0, 6.28), between(0, 6.28)];
  const shape = (theta) => 1 + 0.14 * Math.sin(3 * theta + phase[0]) + 0.06 * Math.sin(7 * theta + phase[1]);
  const metresPerDegLat = 111320;
  const metresPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);

  // A dense outline, scaled so its perimeter is the distance asked for.
  const outline = [];
  for (let i = 0; i <= 720; i += 1) {
    const theta = (i / 720) * 2 * Math.PI;
    outline.push([Math.cos(theta) * shape(theta), Math.sin(theta) * shape(theta)]);
  }
  let perimeter = 0;
  for (let i = 1; i < outline.length; i += 1) {
    perimeter += Math.hypot(outline[i][0] - outline[i - 1][0], outline[i][1] - outline[i - 1][1]);
  }
  const scale = metres / perimeter;
  const cumulative = [0];
  for (let i = 1; i < outline.length; i += 1) {
    cumulative.push(cumulative[i - 1]
      + scale * Math.hypot(outline[i][0] - outline[i - 1][0], outline[i][1] - outline[i - 1][1]));
  }
  const altitudeAt = (d) => 30
    + (hilly ? 35 * Math.sin((d / metres) * 2 * Math.PI * 2) + 12 * Math.sin((d / metres) * 2 * Math.PI * 5) : 4 * Math.sin((d / metres) * 2 * Math.PI));

  return {
    length: cumulative[cumulative.length - 1],
    at(d) {
      let i = 1;
      while (i < cumulative.length - 1 && cumulative[i] < d) i += 1;
      const span = cumulative[i] - cumulative[i - 1] || 1;
      const t = (d - cumulative[i - 1]) / span;
      const x = outline[i - 1][0] + (outline[i][0] - outline[i - 1][0]) * t;
      const y = outline[i - 1][1] + (outline[i][1] - outline[i - 1][1]) * t;
      return [lat + (y * scale) / metresPerDegLat, lng + (x * scale) / metresPerDegLng, altitudeAt(d)];
    },
    /** Rise over run near `d`, clamped — uphill slows a trail runner down. */
    slopeAt(d) {
      return Math.max(-0.5, Math.min(0.5, (altitudeAt(d + 50) - altitudeAt(d)) / 50 * 5));
    },
  };
}

function haversine(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* --------------------------------------------------------------- report */

const check = new DatabaseSync(OUT, { readOnly: true });
const count = (table) => check.prepare(`SELECT count(*) AS c FROM ${table} WHERE deleted_at IS NULL`).get().c;
console.log(`Wrote ${OUT}`);
console.log(`${START} to ${END}, ${migrationFiles.length} migrations recorded`);
console.log([
  `${count('hour_entries')} hour entries`, `${count('meals')} meals`, `${count('foods')} foods`,
  `${count('workouts')} workouts (${workoutsDone})`, `${count('workout_sets')} sets`,
  `${count('cardio_sessions')} cardio sessions`, `${count('cardio_track_points')} route points`,
  `${count('body_weights')} weights`, `${count('todos')} todos`,
].join(' · '));
check.close();
