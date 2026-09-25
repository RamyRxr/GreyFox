import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0011_last_backup_at` — the settings row learns when a backup was exported.
 *
 * Small, and still worth replaying: it runs against the one row every phone
 * has, and a migration that disturbed it would reset the week start, the
 * theme and the rest timer at the same moment it added a column.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');
const TAG = '0011_last_backup_at.sql';
const STAMP = '2026-09-20T10:00:00.000Z';

function apply(db: DatabaseSync, file: string): void {
  const statements = readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
    .split('--> statement-breakpoint')
    .map((statement) => statement.trim())
    .filter(Boolean);
  for (const statement of statements) db.exec(statement);
}

function databaseBefore(tag: string): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql') && name < tag)
    .sort()
    .forEach((name) => apply(db, name));
  return db;
}

/** The settings row as the first-run seed writes it, before this migration. */
function insertSettings(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO settings
     (id, created_at, updated_at, deleted_at, theme, language, start_of_week,
      default_graph_view, todo_mode, show_hour_targets, rest_timer_seconds,
      height_m, seeded_at)
     VALUES ('settings', ?, ?, NULL, 'dark', 'en', 1, 'month', 'matrix', 1, 90, 1.82, ?)`,
  ).run(STAMP, STAMP, STAMP);
}

describe('0011_last_backup_at', () => {
  test('an existing row reads "never", with every setting it had', () => {
    const db = databaseBefore(TAG);
    insertSettings(db);

    apply(db, TAG);

    const row = db.prepare('SELECT * FROM settings').get() as Record<string, unknown>;
    expect(row.last_backup_at).toBeNull();
    expect(row).toMatchObject({
      theme: 'dark',
      start_of_week: 1,
      default_graph_view: 'month',
      todo_mode: 'matrix',
      rest_timer_seconds: 90,
      height_m: 1.82,
      seeded_at: STAMP,
    });
  });

  test('the column takes the timestamp an export writes', () => {
    const db = databaseBefore(TAG);
    insertSettings(db);
    apply(db, TAG);

    db.prepare('UPDATE settings SET last_backup_at = ?').run('2026-09-26T08:30:00.000Z');

    const row = db.prepare('SELECT last_backup_at FROM settings').get() as { last_backup_at: string };
    expect(row.last_backup_at).toBe('2026-09-26T08:30:00.000Z');
  });
});
