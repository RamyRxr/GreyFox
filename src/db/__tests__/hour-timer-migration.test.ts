import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0017_hour_timer` — a stopwatch per hours category.
 *
 * Replayed against categories and entries as phones have them. What must not
 * happen: a category lost or changed, a day's hours touched, a stopwatch that
 * looks as if it has been running since the upgrade, or the readable-name
 * copies breaking (the column is added, never the table rebuilt, so the
 * `0012` triggers stay).
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');
const TAG = '0017_hour_timer.sql';
const STAMP = '2026-10-20T10:00:00.000Z';

function apply(db: DatabaseSync, file: string): void {
  const statements = readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter(Boolean);
  for (const statement of statements) db.exec(statement);
}

function phoneBefore(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql') && name < TAG)
    .sort()
    .forEach((name) => apply(db, name));
  db.prepare(
    `INSERT INTO hour_categories
     (id, created_at, updated_at, deleted_at, name, color, show_on_graph, show_target_on_graph, sort_order, archived_at)
     VALUES ('dev', ?, ?, NULL, 'Dev', 'blue', 1, 0, 0, NULL)`,
  ).run(STAMP, STAMP);
  db.prepare(
    `INSERT INTO hour_entries (id, created_at, updated_at, deleted_at, category_id, entry_date, hours)
     VALUES ('e1', ?, ?, NULL, 'dev', '2026-10-19', 3.5)`,
  ).run(STAMP, STAMP);
  return db;
}

describe('0017_hour_timer', () => {
  test('every category comes through unchanged, with no stopwatch running', () => {
    const db = phoneBefore();
    apply(db, TAG);
    expect(db.prepare('SELECT id, name, color, sort_order, timer_started_at FROM hour_categories').all())
      .toEqual([{ id: 'dev', name: 'Dev', color: 'blue', sort_order: 0, timer_started_at: null }]);
  });

  test('the hours already logged are untouched', () => {
    const db = phoneBefore();
    apply(db, TAG);
    expect(db.prepare('SELECT entry_date, hours, category_name FROM hour_entries').all())
      .toEqual([{ entry_date: '2026-10-19', hours: 3.5, category_name: 'Dev' }]);
  });

  test('a rename still reaches the copied names — the table was not rebuilt', () => {
    const db = phoneBefore();
    apply(db, TAG);
    db.prepare("UPDATE hour_categories SET name = 'Code' WHERE id = 'dev'").run();
    expect(db.prepare('SELECT category_name FROM hour_entries').get()).toEqual({ category_name: 'Code' });
  });
});
