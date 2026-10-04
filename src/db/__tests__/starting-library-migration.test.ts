import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0014_starting_library` — the settings row learns which starting library
 * the phone has been given.
 *
 * Replayed against the one row every phone has. An existing phone must come
 * out at version 0, so it is given the library once on its next launch, and
 * with every setting it had before.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');
const TAG = '0014_starting_library.sql';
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

describe('0014_starting_library', () => {
  test('an existing phone starts at library version 0, with every setting it had', () => {
    const db = databaseBefore(TAG);
    db.prepare(
      `INSERT INTO settings
       (id, created_at, updated_at, deleted_at, theme, language, start_of_week,
        default_graph_view, todo_mode, show_hour_targets, rest_timer_seconds,
        height_m, seeded_at, last_backup_at, reminder_enabled, reminder_minutes)
       VALUES ('settings', ?, ?, NULL, 'light', 'en', 0, 'year', 'matrix', 1, 75, 1.82, ?, ?, 1, 1290)`,
    ).run(STAMP, STAMP, STAMP, '2026-09-30T19:00:00.000Z');

    apply(db, TAG);

    const row = db.prepare('SELECT * FROM settings').get() as Record<string, unknown>;
    expect(row.library_version).toBe(0);
    expect(row).toMatchObject({
      theme: 'light',
      start_of_week: 0,
      default_graph_view: 'year',
      todo_mode: 'matrix',
      rest_timer_seconds: 75,
      height_m: 1.82,
      seeded_at: STAMP,
      last_backup_at: '2026-09-30T19:00:00.000Z',
      reminder_enabled: 1,
      reminder_minutes: 1290,
    });
  });
});
