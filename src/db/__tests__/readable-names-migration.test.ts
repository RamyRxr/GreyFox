import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0012_readable_names` — every row that points at a named row carries a copy
 * of the name, kept by triggers so it can never go stale.
 *
 * What is tested is the promise the migration makes: a copy is filled when a
 * row is written, rewritten when the original is renamed, refreshed when a row
 * is pointed elsewhere, and backfilled for every row that already existed —
 * for every copied column, not a sample of them.
 *
 * **Migrations are applied the way the phone applies them.** Drizzle's Expo
 * migrator hands each chunk between breakpoints to `prepareSync`, which runs
 * the first statement and silently drops the rest. `db.exec` would run them
 * all, so a chunk holding two statements would pass here and half-run on the
 * phone. `prepare(...).run()` behaves like the phone, so any statement that
 * would be dropped there fails a test here.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');
const TAG = '0012_readable_names.sql';
const BREAKPOINT = '--> statement-breakpoint';

interface Link {
  child: string;
  column: string;
  fk: string;
  parent: string;
}

/** Every copy that points one step away. Sets and pins are tested apart. */
const LINKS: Link[] = [
  { child: 'hour_entries', column: 'category_name', fk: 'category_id', parent: 'hour_categories' },
  { child: 'hour_category_targets', column: 'category_name', fk: 'category_id', parent: 'hour_categories' },
  { child: 'nutrition_entries', column: 'field_name', fk: 'field_id', parent: 'nutrition_fields' },
  { child: 'nutrition_field_targets', column: 'field_name', fk: 'field_id', parent: 'nutrition_fields' },
  { child: 'food_nutrition', column: 'food_name', fk: 'food_id', parent: 'foods' },
  { child: 'food_nutrition', column: 'field_name', fk: 'field_id', parent: 'nutrition_fields' },
  { child: 'saved_meal_items', column: 'saved_meal_name', fk: 'saved_meal_id', parent: 'saved_meals' },
  { child: 'saved_meal_items', column: 'food_name', fk: 'food_id', parent: 'foods' },
  { child: 'meal_items', column: 'meal_name', fk: 'meal_id', parent: 'meals' },
  { child: 'meal_items', column: 'food_name', fk: 'food_id', parent: 'foods' },
  { child: 'meal_values', column: 'meal_name', fk: 'meal_id', parent: 'meals' },
  { child: 'meal_values', column: 'field_name', fk: 'field_id', parent: 'nutrition_fields' },
  { child: 'exercises', column: 'muscle_group_name', fk: 'muscle_group_id', parent: 'muscle_groups' },
  { child: 'exercises', column: 'measurement_name', fk: 'measurement_kind', parent: 'measurement_options' },
  { child: 'exercise_links', column: 'exercise_name', fk: 'exercise_id', parent: 'exercises' },
  { child: 'exercise_media', column: 'exercise_name', fk: 'exercise_id', parent: 'exercises' },
  { child: 'workout_template_exercises', column: 'template_name', fk: 'template_id', parent: 'workout_templates' },
  { child: 'workout_template_exercises', column: 'exercise_name', fk: 'exercise_id', parent: 'exercises' },
  { child: 'workouts', column: 'template_name', fk: 'template_id', parent: 'workout_templates' },
  { child: 'workout_exercises', column: 'exercise_name', fk: 'exercise_id', parent: 'exercises' },
  { child: 'cardio_sessions', column: 'cardio_type_name', fk: 'cardio_type_id', parent: 'cardio_types' },
];

/** What a pin's `kind` says, and the table its `item_id` then points into. */
const PIN_KINDS = [
  { kind: 'exercise', table: 'exercises' },
  { kind: 'food', table: 'foods' },
  { kind: 'savedMeal', table: 'saved_meals' },
  { kind: 'template', table: 'workout_templates' },
];

const CHILDREN = [...new Set(LINKS.map((link) => link.child)), 'workout_sets', 'pins'];
const PARENTS = [...new Set(LINKS.map((link) => link.parent))];
const EXPECTED_TRIGGERS = [
  ...CHILDREN.flatMap((child) => [`trg_${child}_names_insert`, `trg_${child}_names_move`]),
  ...PARENTS.map((parent) => `trg_${parent}_rename`),
];

function applyAsPhone(db: DatabaseSync, file: string): void {
  readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
    .split(BREAKPOINT)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .forEach((chunk) => db.prepare(chunk).run());
}

/**
 * Every migration whose file sorts before `tag` — or all of them, with no tag.
 *
 * Foreign keys off, as on the phone: SQLite leaves them off unless asked, the
 * app never asks, and `node:sqlite` would otherwise switch them on — which
 * would reject the placeholder ids `insert` fills required columns with.
 */
function migrated(tag?: string): DatabaseSync {
  const db = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql') && (tag === undefined || name < tag))
    .sort()
    .forEach((name) => applyAsPhone(db, name));
  return db;
}

interface ColumnInfo {
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
}

/**
 * Inserts a row with the given values, filling every other required column
 * with a placeholder — so a test names only the columns it is about, and does
 * not break the next time an unrelated column is added to the table.
 */
function insert(db: DatabaseSync, table: string, values: Record<string, SQLInputValue>): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as ColumnInfo[];
  const row: Record<string, SQLInputValue> = { ...values };
  for (const column of columns) {
    if (column.name in row || column.notnull === 0 || column.dflt_value !== null) continue;
    row[column.name] = column.type.toUpperCase() === 'TEXT' ? 'x' : 0;
  }
  const names = Object.keys(row);
  db.prepare(
    `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
  ).run(...names.map((name) => row[name]));
}

function read(db: DatabaseSync, table: string, column: string, id: string): unknown {
  const row = db.prepare(`SELECT ${column} AS value FROM ${table} WHERE id = ?`).get(id) as
    | { value: unknown }
    | undefined;
  return row?.value;
}

describe('0012_readable_names', () => {
  /*
    Two databases, migrated once: `after` has every migration, `before` stops
    short of this one. Each test runs inside a transaction that is rolled back
    when it ends, so every test starts from the same fresh database without
    replaying thirteen migrations a hundred times. Applying 0012 inside that
    transaction is faithful too: the phone's migrator wraps its run in one.
  */
  let after: DatabaseSync;
  let before: DatabaseSync;

  beforeAll(() => {
    after = migrated();
    before = migrated(TAG);
  });
  beforeEach(() => {
    after.exec('BEGIN');
    before.exec('BEGIN');
  });
  afterEach(() => {
    after.exec('ROLLBACK');
    before.exec('ROLLBACK');
  });

  test('every trigger it adds is still there after the last migration', () => {
    // Whichever migration is last. A later one that rebuilds one of these
    // tables drops its triggers with it, and this is the only thing that would
    // notice: the copies would simply stop updating.
    const db = after;

    const present = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all() as
      { name: string }[]).map((row) => row.name);

    expect(EXPECTED_TRIGGERS).toHaveLength(44);
    expect(present).toEqual(expect.arrayContaining(EXPECTED_TRIGGERS));
  });

  describe.each(LINKS)('$child.$column', ({ child, column, fk, parent }) => {
    test('is filled when a row is written', () => {
      const db = after;
      insert(db, parent, { id: 'p1', name: 'Alpha' });

      insert(db, child, { id: 'c1', [fk]: 'p1' });

      expect(read(db, child, column, 'c1')).toBe('Alpha');
    });

    test('is rewritten when the original is renamed, and only its own rows', () => {
      const db = after;
      insert(db, parent, { id: 'p1', name: 'Alpha' });
      insert(db, parent, { id: 'p2', name: 'Other' });
      insert(db, child, { id: 'c1', [fk]: 'p1' });
      insert(db, child, { id: 'c2', [fk]: 'p2' });

      db.prepare(`UPDATE ${parent} SET name = 'Beta' WHERE id = 'p1'`).run();

      expect(read(db, child, column, 'c1')).toBe('Beta');
      expect(read(db, child, column, 'c2')).toBe('Other');
    });

    test('follows the row when it is pointed at another original', () => {
      const db = after;
      insert(db, parent, { id: 'p1', name: 'Alpha' });
      insert(db, parent, { id: 'p2', name: 'Gamma' });
      insert(db, child, { id: 'c1', [fk]: 'p1' });

      db.prepare(`UPDATE ${child} SET ${fk} = 'p2' WHERE id = 'c1'`).run();

      expect(read(db, child, column, 'c1')).toBe('Gamma');
    });

    test('is backfilled for a row that existed before the migration', () => {
      const db = before;
      insert(db, parent, { id: 'p1', name: 'Alpha' });
      insert(db, child, { id: 'c1', [fk]: 'p1' });

      applyAsPhone(db, TAG);

      expect(read(db, child, column, 'c1')).toBe('Alpha');
    });
  });

  describe('workout_sets.exercise_name, two steps away', () => {
    function withOneSet(db: DatabaseSync): void {
      insert(db, 'exercises', { id: 'bench', name: 'Bench press' });
      insert(db, 'workout_exercises', { id: 'we1', exercise_id: 'bench' });
      insert(db, 'workout_sets', { id: 's1', workout_exercise_id: 'we1' });
    }

    test('is filled through the workout exercise', () => {
      const db = after;
      withOneSet(db);

      expect(read(db, 'workout_sets', 'exercise_name', 's1')).toBe('Bench press');
    });

    test('is rewritten when the exercise is renamed', () => {
      const db = after;
      withOneSet(db);

      db.prepare("UPDATE exercises SET name = 'Incline press' WHERE id = 'bench'").run();

      expect(read(db, 'workout_sets', 'exercise_name', 's1')).toBe('Incline press');
    });

    test('follows the workout exercise when it is pointed at another exercise', () => {
      const db = after;
      withOneSet(db);
      insert(db, 'exercises', { id: 'squat', name: 'Squat' });

      db.prepare("UPDATE workout_exercises SET exercise_id = 'squat' WHERE id = 'we1'").run();

      expect(read(db, 'workout_sets', 'exercise_name', 's1')).toBe('Squat');
    });

    test('follows the set when it is moved to another workout exercise', () => {
      const db = after;
      withOneSet(db);
      insert(db, 'exercises', { id: 'row', name: 'Row' });
      insert(db, 'workout_exercises', { id: 'we2', exercise_id: 'row' });

      db.prepare("UPDATE workout_sets SET workout_exercise_id = 'we2' WHERE id = 's1'").run();

      expect(read(db, 'workout_sets', 'exercise_name', 's1')).toBe('Row');
    });

    test('is backfilled for a set that existed before the migration', () => {
      const db = before;
      withOneSet(db);

      applyAsPhone(db, TAG);

      expect(read(db, 'workout_sets', 'exercise_name', 's1')).toBe('Bench press');
    });
  });

  describe.each(PIN_KINDS)('a $kind pin', ({ kind, table }) => {
    test('carries the name of what it pins, and keeps it on a rename', () => {
      const db = after;
      insert(db, table, { id: 'item', name: 'Alpha' });
      insert(db, 'pins', { id: 'pin', kind, item_id: 'item' });
      expect(read(db, 'pins', 'item_name', 'pin')).toBe('Alpha');

      db.prepare(`UPDATE ${table} SET name = 'Beta' WHERE id = 'item'`).run();

      expect(read(db, 'pins', 'item_name', 'pin')).toBe('Beta');
    });

    test('is backfilled if it existed before the migration', () => {
      const db = before;
      insert(db, table, { id: 'item', name: 'Alpha' });
      insert(db, 'pins', { id: 'pin', kind, item_id: 'item' });

      applyAsPhone(db, TAG);

      expect(read(db, 'pins', 'item_name', 'pin')).toBe('Alpha');
    });
  });

  test('a rename of one kind of thing does not touch pins of another', () => {
    // An exercise and a food can never share a UUID in practice, but the
    // trigger must not rely on that: it matches on kind as well as id.
    const db = after;
    insert(db, 'exercises', { id: 'same', name: 'Plank' });
    insert(db, 'foods', { id: 'same', name: 'Oats' });
    insert(db, 'pins', { id: 'pin', kind: 'food', item_id: 'same' });

    db.prepare("UPDATE exercises SET name = 'Side plank' WHERE id = 'same'").run();

    expect(read(db, 'pins', 'item_name', 'pin')).toBe('Oats');
  });

  test('saving anything but the name leaves the copies alone', () => {
    // Editing a category's colour must not rewrite two hundred logged days.
    // The copy is hand-edited first so a rewrite would show.
    const db = after;
    insert(db, 'hour_categories', { id: 'p1', name: 'Dev', color: '#111111' });
    insert(db, 'hour_entries', { id: 'c1', category_id: 'p1' });
    db.prepare("UPDATE hour_entries SET category_name = 'untouched' WHERE id = 'c1'").run();

    db.prepare("UPDATE hour_categories SET color = '#222222' WHERE id = 'p1'").run();
    db.prepare("UPDATE hour_categories SET name = 'Dev' WHERE id = 'p1'").run();

    expect(read(db, 'hour_entries', 'category_name', 'c1')).toBe('untouched');
  });

  test('a row whose original is missing has no name rather than a wrong one', () => {
    const db = after;

    insert(db, 'hour_entries', { id: 'c1', category_id: 'gone' });

    expect(read(db, 'hour_entries', 'category_name', 'c1')).toBeNull();
  });
});
