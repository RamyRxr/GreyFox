import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0013_daily_reminder` — the settings row learns the daily reminder.
 *
 * Replayed against the one row every phone has. The two things that must not
 * happen are silent: a phone that starts notifying after an update nobody
 * asked for, and a migration that disturbs the settings already in the row.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');
const TAG = '0013_daily_reminder.sql';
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

/** The settings row as a phone has it before this migration. */
function insertSettings(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO settings
     (id, created_at, updated_at, deleted_at, theme, language, start_of_week,
      default_graph_view, todo_mode, show_hour_targets, rest_timer_seconds,
      height_m, seeded_at, last_backup_at)
     VALUES ('settings', ?, ?, NULL, 'light', 'en', 0, 'year', 'matrix', 1, 75, 1.82, ?, ?)`,
  ).run(STAMP, STAMP, STAMP, '2026-09-30T19:00:00.000Z');
}

describe('0013_daily_reminder', () => {
  test('an existing phone has the reminder off, at 20:00, with every setting it had', () => {
    const db = databaseBefore(TAG);
    insertSettings(db);

    apply(db, TAG);

    const row = db.prepare('SELECT * FROM settings').get() as Record<string, unknown>;
    expect(row.reminder_enabled).toBe(0);
    expect(row.reminder_minutes).toBe(1200);
    expect(row).toMatchObject({
      theme: 'light',
      start_of_week: 0,
      default_graph_view: 'year',
      todo_mode: 'matrix',
      rest_timer_seconds: 75,
      height_m: 1.82,
      seeded_at: STAMP,
      last_backup_at: '2026-09-30T19:00:00.000Z',
    });
  });

  test('switching off keeps the chosen time', () => {
    const db = databaseBefore(TAG);
    insertSettings(db);
    apply(db, TAG);

    db.prepare('UPDATE settings SET reminder_enabled = 1, reminder_minutes = 1290').run();
    db.prepare('UPDATE settings SET reminder_enabled = 0').run();

    const row = db.prepare('SELECT reminder_enabled, reminder_minutes FROM settings').get() as
      { reminder_enabled: number; reminder_minutes: number };
    expect(row).toEqual({ reminder_enabled: 0, reminder_minutes: 1290 });
  });

  test('a fresh install gets the same defaults without being told', () => {
    const db = databaseBefore('9999');
    db.prepare(
      `INSERT INTO settings
       (id, created_at, updated_at, theme, language, start_of_week, default_graph_view,
        todo_mode, show_hour_targets, rest_timer_seconds)
       VALUES ('settings', ?, ?, 'system', 'en', 1, 'week', 'simple', 1, 90)`,
    ).run(STAMP, STAMP);

    const row = db.prepare('SELECT reminder_enabled, reminder_minutes FROM settings').get();
    expect(row).toEqual({ reminder_enabled: 0, reminder_minutes: 1200 });
  });
});
