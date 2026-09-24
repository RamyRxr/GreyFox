import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { datedWrite } from '../dated-write';
import {
  SINCE_ALWAYS, isRedundantChange, targetOn, type TargetChange,
} from '../../lib/target-history';

/**
 * `0009_goal_history` — goals become a history instead of one number.
 *
 * This replays on a phone holding every goal Ramy has set, and it drops the
 * columns those goals live in. If the copy runs after the drop, or misses a
 * row, the goals are simply gone: no error, just categories with no target the
 * next time the app opens. So the migration is tested against real SQLite with
 * data shaped the way a device holds it before the upgrade.
 *
 * The second half mirrors the write `setHourTarget` performs, against the
 * shipped index, the same way `hours-sql.test.ts` does for entries — see the
 * note there on why the repository itself cannot run in Node.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');

const STAMP = '2026-09-20T10:00:00.000Z';
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function apply(db: DatabaseSync, file: string): void {
  const statements = readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter(Boolean);
  for (const statement of statements) db.exec(statement);
}

function migrationsBefore(tag: string): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql') && name < tag)
    .sort();
}

/** A category as a build before 0009 wrote it — the goal on the row itself. */
function insertLegacyCategory(
  db: DatabaseSync,
  id: string,
  target: number | null,
  updatedAt = STAMP,
): void {
  db.prepare(
    `INSERT INTO hour_categories
     (id, created_at, updated_at, deleted_at, name, color, target_hours_per_day,
      show_on_graph, show_target_on_graph, sort_order, archived_at)
     VALUES (?, ?, ?, NULL, ?, '#7ab8b0', ?, 1, 1, 0, NULL)`,
  ).run(id, STAMP, updatedAt, `Category ${id}`, target);
}

function insertLegacyField(db: DatabaseSync, id: string, target: number | null): void {
  db.prepare(
    `INSERT INTO nutrition_fields
     (id, created_at, updated_at, deleted_at, name, unit, color, show_on_graph,
      show_target_on_graph, show_on_today, daily_target, sort_order, archived_at)
     VALUES (?, ?, ?, NULL, ?, 'g', '#7ab8b0', 1, 1, 1, ?, 0, NULL)`,
  ).run(id, STAMP, STAMP, `Field ${id}`, target);
}

function columnsOf(db: DatabaseSync, table: string): string[] {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[])
    .map((column) => column.name);
}

let db: DatabaseSync;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const file of migrationsBefore('0009')) apply(db, file);
});

afterEach(() => db.close());

describe('0009 carries every goal into its history', () => {
  it('turns each hours goal into one change that covers all of time', () => {
    insertLegacyCategory(db, 'sleep', 8, '2026-09-18T07:00:00.000Z');

    apply(db, '0009_goal_history.sql');

    const rows = db
      .prepare('SELECT * FROM hour_category_targets')
      .all() as {
        id: string; created_at: string; updated_at: string; deleted_at: string | null;
        category_id: string; effective_from: string; value: number;
      }[];

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      category_id: 'sleep',
      effective_from: SINCE_ALWAYS,
      value: 8,
      deleted_at: null,
      // When the goal was last set is the best record there is of it.
      created_at: '2026-09-18T07:00:00.000Z',
      updated_at: '2026-09-18T07:00:00.000Z',
    });
  });

  it('keeps every past day reading the goal it reads today', () => {
    insertLegacyCategory(db, 'sleep', 7.5);
    apply(db, '0009_goal_history.sql');

    const changes = (db
      .prepare('SELECT effective_from, value FROM hour_category_targets')
      .all() as { effective_from: string; value: number }[])
      .map((row): TargetChange => ({ effectiveFrom: row.effective_from, value: row.value }));

    expect(targetOn(changes, '2020-01-01')).toBe(7.5);
    expect(targetOn(changes, '2026-09-24')).toBe(7.5);
  });

  it('writes nothing for a category that had no goal', () => {
    insertLegacyCategory(db, 'dev', null);
    apply(db, '0009_goal_history.sql');

    expect(db.prepare('SELECT COUNT(*) AS n FROM hour_category_targets').get()).toEqual({ n: 0 });
  });

  it('keeps a goal of zero, which is not the same as no goal', () => {
    insertLegacyCategory(db, 'gaming', 0);
    apply(db, '0009_goal_history.sql');

    const row = db.prepare('SELECT value FROM hour_category_targets').get() as { value: number };
    expect(row.value).toBe(0);
  });

  it('does the same for nutrition fields', () => {
    insertLegacyField(db, 'kcal', 2400);
    insertLegacyField(db, 'salt', null);

    apply(db, '0009_goal_history.sql');

    const rows = db
      .prepare('SELECT field_id, effective_from, value FROM nutrition_field_targets')
      .all();
    expect(rows).toEqual([{ field_id: 'kcal', effective_from: SINCE_ALWAYS, value: 2400 }]);
  });

  it('drops the old columns only after copying them', () => {
    insertLegacyCategory(db, 'sleep', 8);
    insertLegacyField(db, 'kcal', 2400);

    apply(db, '0009_goal_history.sql');

    expect(columnsOf(db, 'hour_categories')).not.toContain('target_hours_per_day');
    expect(columnsOf(db, 'nutrition_fields')).not.toContain('daily_target');
    // And the copies exist — a drop that ran first would leave these empty.
    expect(db.prepare('SELECT COUNT(*) AS n FROM hour_category_targets').get()).toEqual({ n: 1 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM nutrition_field_targets').get()).toEqual({ n: 1 });
  });

  it('leaves the rest of each category exactly as it was', () => {
    insertLegacyCategory(db, 'sleep', 8);
    apply(db, '0009_goal_history.sql');

    const row = db
      .prepare('SELECT id, name, color, show_on_graph, sort_order FROM hour_categories')
      .get();
    expect(row).toEqual({
      id: 'sleep', name: 'Category sleep', color: '#7ab8b0', show_on_graph: 1, sort_order: 0,
    });
  });

  it('gives every carried-over goal its own version 4 UUID', () => {
    for (let index = 0; index < 50; index += 1) insertLegacyCategory(db, `c${index}`, index + 1);

    apply(db, '0009_goal_history.sql');

    const ids = (db.prepare('SELECT id FROM hour_category_targets').all() as { id: string }[])
      .map((row) => row.id);
    expect(ids).toHaveLength(50);
    for (const id of ids) expect(id).toMatch(UUID_V4);
    expect(new Set(ids).size).toBe(50);
  });

  it('replays on a database that has never held a category', () => {
    expect(() => apply(db, '0009_goal_history.sql')).not.toThrow();
  });
});

/*
  The write, against the shipped index.

  Mirrors `setHourTarget` in `db/repositories/hours.ts`: find the row at this
  category and day (tombstones included, so one can be revived), decide with
  the same two pure functions the repository uses, and run the statement that
  decision names. If `setHourTarget` changes, change this with it.
*/
describe('setting a goal from a day', () => {
  let nextId = 0;

  function liveChanges(categoryId: string): TargetChange[] {
    return (db
      .prepare(
        `SELECT effective_from, value FROM hour_category_targets
         WHERE category_id = ? AND deleted_at IS NULL`,
      )
      .all(categoryId) as { effective_from: string; value: number | null }[])
      .map((row) => ({ effectiveFrom: row.effective_from, value: row.value }));
  }

  function setHourTarget(categoryId: string, from: string, value: number | null): void {
    const existing = db
      .prepare(
        `SELECT id FROM hour_category_targets
         WHERE category_id = ? AND effective_from = ?
         ORDER BY deleted_at IS NOT NULL LIMIT 1`,
      )
      .all(categoryId, from) as { id: string }[];
    const redundant = isRedundantChange(liveChanges(categoryId), from, value);

    switch (datedWrite(existing.length > 0, !redundant)) {
      case 'ignore':
        return;
      case 'clear':
        db.prepare('UPDATE hour_category_targets SET deleted_at = ?, updated_at = ? WHERE id = ?')
          .run(STAMP, STAMP, existing[0].id);
        return;
      case 'revive':
        db.prepare(
          `UPDATE hour_category_targets SET value = ?, deleted_at = NULL, updated_at = ?
           WHERE id = ?`,
        ).run(value, STAMP, existing[0].id);
        return;
      case 'insert':
        nextId += 1;
        db.prepare(
          `INSERT INTO hour_category_targets
           (id, created_at, updated_at, deleted_at, category_id, effective_from, value)
           VALUES (?, ?, ?, NULL, ?, ?, ?)`,
        ).run(`t${nextId}`, STAMP, STAMP, categoryId, from, value);
    }
  }

  beforeEach(() => {
    insertLegacyCategory(db, 'sleep', 8);
    apply(db, '0009_goal_history.sql');
  });

  it('changes the goal from that day on and leaves the days before it alone', () => {
    setHourTarget('sleep', '2026-09-20', 7);

    const changes = liveChanges('sleep');
    expect(targetOn(changes, '2026-09-19')).toBe(8);
    expect(targetOn(changes, '2026-09-20')).toBe(7);
    expect(targetOn(changes, '2027-01-01')).toBe(7);
  });

  it('keeps one live change per day however many times it is typed', () => {
    // "7", "7.", "7.5" — every keystroke writes, and must land on one row.
    setHourTarget('sleep', '2026-09-24', 7);
    setHourTarget('sleep', '2026-09-24', null);
    setHourTarget('sleep', '2026-09-24', 7.5);

    const live = db
      .prepare(
        `SELECT value FROM hour_category_targets
         WHERE category_id = 'sleep' AND effective_from = '2026-09-24' AND deleted_at IS NULL`,
      )
      .all();
    expect(live).toEqual([{ value: 7.5 }]);
  });

  it('removes the change when the old goal is typed back', () => {
    setHourTarget('sleep', '2026-09-24', 7);
    setHourTarget('sleep', '2026-09-24', 8);

    // Nothing left but the original — no row restating what was already true.
    expect(liveChanges('sleep')).toEqual([{ effectiveFrom: SINCE_ALWAYS, value: 8 }]);
  });

  it('revives a removed change rather than tripping over its tombstone', () => {
    setHourTarget('sleep', '2026-09-24', 7);
    setHourTarget('sleep', '2026-09-24', 8);
    expect(() => setHourTarget('sleep', '2026-09-24', 6)).not.toThrow();

    expect(targetOn(liveChanges('sleep'), '2026-09-24')).toBe(6);
    const all = db
      .prepare("SELECT COUNT(*) AS n FROM hour_category_targets WHERE effective_from = '2026-09-24'")
      .get();
    expect(all).toEqual({ n: 1 });
  });

  /*
    A change keeps its own start day. Setting today does not reach past a
    change already scheduled for later — that one was its own decision.
  */
  it('leaves a change scheduled for a later day in place', () => {
    setHourTarget('sleep', '2026-10-01', 7);
    setHourTarget('sleep', '2026-09-24', 6);

    const changes = liveChanges('sleep');
    expect(targetOn(changes, '2026-09-23')).toBe(8);
    expect(targetOn(changes, '2026-09-30')).toBe(6);
    expect(targetOn(changes, '2026-10-01')).toBe(7);
  });

  it('refuses two live changes for one category on one day at the database', () => {
    const insert = (id: string) =>
      db.prepare(
        `INSERT INTO hour_category_targets
         (id, created_at, updated_at, deleted_at, category_id, effective_from, value)
         VALUES (?, ?, ?, NULL, 'sleep', '2026-09-24', 5)`,
      ).run(id, STAMP, STAMP);

    insert('a');
    expect(() => insert('b')).toThrow(/UNIQUE/);
  });

  it('refuses a change for a category that does not exist', () => {
    expect(() =>
      db.prepare(
        `INSERT INTO hour_category_targets
         (id, created_at, updated_at, deleted_at, category_id, effective_from, value)
         VALUES ('x', ?, ?, NULL, 'nobody', '2026-09-24', 5)`,
      ).run(STAMP, STAMP),
    ).toThrow(/FOREIGN KEY/);
  });
});
