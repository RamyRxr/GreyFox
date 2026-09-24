import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The hours upsert, against real SQLite.
 *
 * `docs/principles.md` names upsert-on-`(category_id, entry_date)` as one of the places
 * where being wrong is silent: a duplicate row does not throw, it just makes a
 * day's total quietly double.
 *
 * ## Why this talks to SQLite directly instead of calling the repository
 *
 * `db/repositories/hours.ts` imports `expo-sqlite`, which is a native module —
 * it does not exist in Node, and mocking it would mean asserting against the
 * mock rather than against a database. What is actually worth protecting here
 * is the **SQL contract**: that the shipped migration's partial unique index
 * behaves as intended, and that the write sequence the repository performs
 * cannot produce two live rows for one pair.
 *
 * So this replays every file in `drizzle/` exactly as a device would and
 * mirrors the repository's statements against the result. It is a real test of the schema and
 * of the algorithm; it is **not** a test that the repository file contains this
 * algorithm. If `setHourEntry` is changed, change it here too — the comment is
 * the link, because the type system cannot be.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');

const CATEGORY = 'cat-dev';
const DATE = '2026-09-16';
const STAMP = '2026-09-16T10:00:00.000Z';

let db: DatabaseSync;
let nextId = 0;

/**
 * Replays every migration in order, the way a device does on launch.
 *
 * Reading the directory rather than naming one file is deliberate: a migration
 * added later but never replayed here would leave this suite testing a schema
 * that no longer ships. Sorting by filename is what Drizzle's own journal does
 * — the numeric prefix is the order.
 */
function freshDatabase(): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const statements = readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
      .split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter(Boolean);
    for (const statement of statements) database.exec(statement);
  }

  database
    .prepare(
      // No goal column: since `0009` a goal lives in `hour_category_targets`.
      `INSERT INTO hour_categories
       (id, created_at, updated_at, deleted_at, name, color,
        show_on_graph, show_target_on_graph, sort_order, archived_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(CATEGORY, STAMP, STAMP, null, 'Dev', '#7ab8b0', 1, 1, 0, null);

  return database;
}

/** Mirrors `setHourEntry` in `db/repositories/hours.ts`. */
function setHourEntry(categoryId: string, date: string, hours: number | null): void {
  const existing = db
    .prepare('SELECT id FROM hour_entries WHERE category_id = ? AND entry_date = ? LIMIT 1')
    .all(categoryId, date) as { id: string }[];

  if (hours === null) {
    if (existing.length === 0) return;
    db.prepare('UPDATE hour_entries SET deleted_at = ?, updated_at = ? WHERE id = ?')
      .run(STAMP, STAMP, existing[0].id);
    return;
  }

  if (existing.length > 0) {
    db.prepare('UPDATE hour_entries SET hours = ?, deleted_at = NULL, updated_at = ? WHERE id = ?')
      .run(hours, STAMP, existing[0].id);
    return;
  }

  db.prepare(
    `INSERT INTO hour_entries
     (id, created_at, updated_at, deleted_at, category_id, entry_date, hours)
     VALUES (?,?,?,?,?,?,?)`,
  ).run(`id-${(nextId += 1)}`, STAMP, STAMP, null, categoryId, date, hours);
}

const liveHours = (date: string) =>
  (
    db
      .prepare('SELECT hours FROM hour_entries WHERE entry_date = ? AND deleted_at IS NULL')
      .all(date) as { hours: number }[]
  ).map((row) => row.hours);

const rowCount = () =>
  (db.prepare('SELECT count(*) AS c FROM hour_entries').get() as { c: number }).c;

beforeEach(() => {
  db = freshDatabase();
  nextId = 0;
});

afterEach(() => db.close());

describe('the shipped migrations', () => {
  it('replay in order into the full schema', () => {
    const tables = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .all() as { name: string }[]
    ).map((row) => row.name);

    // 25 from 0000, meal_values from 0001, pins from 0002, workout_draft from
    // 0003, body_weights from 0005, and the two goal histories from 0009.
    // (0004 added a column, not a table.)
    expect(tables).toHaveLength(31);
    expect(tables).toContain('meal_values');
    expect(tables).toContain('pins');
    expect(tables).toContain('workout_draft');
    expect(tables).toContain('body_weights');
    expect(tables).toContain('hour_category_targets');
    expect(tables).toContain('nutrition_field_targets');
  });

  /*
    Every migration after 0000 must keep every value it finds. A migration that dropped or rewrote a table from
    0000 would take real days with it on any phone that had already run it,
    and there is no reset — the file is inside app storage on a device you
    cannot reach.

    0009 is the one migration that removes anything: the two single-goal
    columns, and only after copying every value out of them into the goal
    history tables. `goal-history-migration.test.ts` proves the copy row by
    row, and that the drop cannot run first.
  */
  it('leave the tables 0000 created intact', () => {
    const tables = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        .all() as { name: string }[]
    ).map((row) => row.name);

    for (const name of ['hour_entries', 'hour_categories', 'meals', 'meal_items', 'settings']) {
      expect(tables).toContain(name);
    }
  });

  /*
    `title` was missed when 0000 was written, while the recording screen was
    already setting it and two screens were already reading it. 0002 adds the
    column nullable, so a session saved before it shipped simply has no title
    rather than a fabricated one.
  */
  /*
    The draft is the one blob in the schema, and it is the right call precisely
    because nothing queries it: it is read and written whole, and it holds
    half-typed text like `'77.'` that has no honest column type.
  */
  it('give workout_draft a single non-null state column', () => {
    const columns = db.prepare('PRAGMA table_info(workout_draft)').all() as
      { name: string; notnull: number }[];
    const state = columns.find((column) => column.name === 'state');
    expect(state).toBeDefined();
    expect(state?.notnull).toBe(1);
  });

  it('add cardio_sessions.title as nullable', () => {
    const columns = (
      db.prepare('PRAGMA table_info(cardio_sessions)').all() as
        { name: string; notnull: number }[]
    );
    const title = columns.find((column) => column.name === 'title');
    expect(title).toBeDefined();
    expect(title?.notnull).toBe(0);
  });
});

describe('setHourEntry', () => {
  it('logs a value', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    expect(liveHours(DATE)).toEqual([2.5]);
    expect(rowCount()).toBe(1);
  });

  /*
    The upsert itself. Changing a value must rewrite the row, not add one —
    two live rows for the same (category, date) would silently double the day.
  */
  it('updates in place rather than inserting beside', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    setHourEntry(CATEGORY, DATE, 3);
    expect(liveHours(DATE)).toEqual([3]);
    expect(rowCount()).toBe(1);
  });

  it('clears to a tombstone rather than removing the row', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    setHourEntry(CATEGORY, DATE, null);
    expect(liveHours(DATE)).toEqual([]);
    // The row survives as a tombstone: a row that simply vanished would be
    // indistinguishable from one that never existed.
    expect(rowCount()).toBe(1);
  });

  it('revives the tombstone when the same day is logged again', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    setHourEntry(CATEGORY, DATE, null);
    setHourEntry(CATEGORY, DATE, 4);
    expect(liveHours(DATE)).toEqual([4]);
    // Still one row. Typing, clearing and retyping is ordinary use; inserting
    // each time would grow a row per edit for a single day.
    expect(rowCount()).toBe(1);
  });

  it('does not invent a deletion for a pair that was never logged', () => {
    setHourEntry(CATEGORY, DATE, null);
    expect(rowCount()).toBe(0);
  });

  it('keeps each date in its own row', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    setHourEntry(CATEGORY, '2026-09-17', 1.5);
    expect(liveHours(DATE)).toEqual([2.5]);
    expect(liveHours('2026-09-17')).toEqual([1.5]);
    expect(rowCount()).toBe(2);
  });

  it('survives a clear/re-log cycle repeated many times without growing', () => {
    for (let i = 0; i < 20; i += 1) {
      setHourEntry(CATEGORY, DATE, i);
      setHourEntry(CATEGORY, DATE, null);
    }
    setHourEntry(CATEGORY, DATE, 7);
    expect(liveHours(DATE)).toEqual([7]);
    expect(rowCount()).toBe(1);
  });
});

describe('the partial unique index', () => {
  /*
    Scoped to live rows on purpose. A plain unique constraint would count
    tombstones, so clearing a value and logging it again would be rejected by a
    soft-deleted row still occupying the slot — a bug that only appears after a
    value has been cleared, which is exactly when nobody is looking for it.
  */
  it('rejects a second live row for one (category, date)', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    expect(() =>
      db
        .prepare(
          `INSERT INTO hour_entries
           (id, created_at, updated_at, deleted_at, category_id, entry_date, hours)
           VALUES (?,?,?,?,?,?,?)`,
        )
        .run('dupe', STAMP, STAMP, null, CATEGORY, DATE, 9),
    ).toThrow();
  });

  it('allows a tombstone to sit beside a live row for the same pair', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    db.prepare(
      `INSERT INTO hour_entries
       (id, created_at, updated_at, deleted_at, category_id, entry_date, hours)
       VALUES (?,?,?,?,?,?,?)`,
    ).run('ghost', STAMP, STAMP, STAMP, CATEGORY, DATE, 9);

    expect(liveHours(DATE)).toEqual([2.5]);
    expect(rowCount()).toBe(2);
  });
});

describe('archiving a category', () => {
  it('hides the category without touching the hours it owns', () => {
    setHourEntry(CATEGORY, DATE, 2.5);
    db.prepare('UPDATE hour_categories SET archived_at = ? WHERE id = ?').run(STAMP, CATEGORY);

    const live = db
      .prepare('SELECT id FROM hour_categories WHERE deleted_at IS NULL AND archived_at IS NULL')
      .all();
    expect(live).toHaveLength(0);
    // Archive, never delete: the logged hours stay for historical charts.
    expect(liveHours(DATE)).toEqual([2.5]);
  });
});
