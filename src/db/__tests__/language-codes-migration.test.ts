import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0016_language_codes` — the language setting stores a code.
 *
 * Replayed against the settings row as phones have it. Wrong silently either
 * way: a phone left holding 'English' would read as no language at all, and
 * one turned to the wrong language would greet its owner in words they asked
 * not to see.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');
const TAG = '0016_language_codes.sql';
const STAMP = '2026-10-20T10:00:00.000Z';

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

/** A phone's settings row before this migration, holding `language`. */
function phoneWith(language: string): DatabaseSync {
  const db = databaseBefore(TAG);
  db.prepare(
    `INSERT INTO settings
     (id, created_at, updated_at, deleted_at, theme, language, start_of_week,
      default_graph_view, todo_mode, show_hour_targets, rest_timer_seconds,
      height_m, seeded_at, last_backup_at)
     VALUES ('settings', ?, ?, NULL, 'light', ?, 1, 'month', 'matrix', 1, 75, 1.82, ?, NULL)`,
  ).run(STAMP, STAMP, language, STAMP);
  return db;
}

const languageAfter = (db: DatabaseSync) => {
  apply(db, TAG);
  return (db.prepare('SELECT language FROM settings').get() as { language: string }).language;
};

describe('0016_language_codes', () => {
  test("the seed's 'English' — never a choice — follows the phone", () => {
    expect(languageAfter(phoneWith('English'))).toBe('system');
  });

  test("'Français', the one value someone could have picked, becomes French", () => {
    expect(languageAfter(phoneWith('Français'))).toBe('fr');
  });

  test('a code already in place is kept', () => {
    expect(languageAfter(phoneWith('fr'))).toBe('fr');
    expect(languageAfter(phoneWith('en'))).toBe('en');
  });

  test('anything else follows the phone', () => {
    expect(languageAfter(phoneWith('Deutsch'))).toBe('system');
  });

  test('leaves every other setting as it was', () => {
    const db = phoneWith('English');
    apply(db, TAG);
    expect(db.prepare('SELECT * FROM settings').get()).toMatchObject({
      theme: 'light',
      start_of_week: 1,
      default_graph_view: 'month',
      todo_mode: 'matrix',
      rest_timer_seconds: 75,
      height_m: 1.82,
    });
  });
});
