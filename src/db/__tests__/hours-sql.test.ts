import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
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
 * So this applies `drizzle/0000_*.sql` exactly as a device would and mirrors
 * the repository's statements against it. It is a real test of the schema and
 * of the algorithm; it is **not** a test that the repository file contains this
 * algorithm. If `setHourEntry` is changed, change it here too — the comment is
 * the link, because the type system cannot be.
 */

const MIGRATION = join(__dirname, '..', '..', '..', 'drizzle', '0000_special_ultron.sql');

const CATEGORY = 'cat-dev';
const DATE = '2026-09-16';
const STAMP = '2026-09-16T10:00:00.000Z';

let db: DatabaseSync;
let nextId = 0;

function freshDatabase(): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  const statements = readFileSync(MIGRATION, 'utf8')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter(Boolean);
  for (const statement of statements) database.exec(statement);

  database
    .prepare(
      `INSERT INTO hour_categories
       (id, created_at, updated_at, deleted_at, name, color, target_hours_per_day,
        show_on_graph, show_target_on_graph, sort_order, archived_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(CATEGORY, STAMP, STAMP, null, 'Dev', '#7ab8b0', null, 1, 1, 0, null);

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

describe('the shipped migration', () => {
  it('creates all 25 tables', () => {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[];
    expect(tables).toHaveLength(25);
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
