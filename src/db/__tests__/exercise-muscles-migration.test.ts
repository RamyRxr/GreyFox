import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0015_exercise_muscles` — every exercise learns which muscles it works.
 *
 * Replayed against an exercise like the ones already on phones: it must come
 * through with everything it had, its muscles empty (no map is shown until
 * the starting library fills them in), and its readable-name copies intact.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');
const TAG = '0015_exercise_muscles.sql';
const STAMP = '2026-10-04T10:00:00.000Z';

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

describe('0015_exercise_muscles', () => {
  test('an existing exercise keeps everything it had and starts with no muscles', () => {
    const db = databaseBefore(TAG);
    db.prepare(
      `INSERT INTO muscle_groups (id, created_at, updated_at, deleted_at, name, sort_order)
       VALUES ('legs', ?, ?, NULL, 'Legs', 6)`,
    ).run(STAMP, STAMP);
    db.prepare(
      `INSERT INTO exercises
       (id, created_at, updated_at, deleted_at, name, muscle_group_id, description,
        equipment, measurement_kind, archived_at)
       VALUES ('squat', ?, ?, NULL, 'Barbell Back Squat', 'legs', 'Brace, then sit back.',
               'Bar', 'weight_reps', NULL)`,
    ).run(STAMP, STAMP);

    apply(db, TAG);

    const row = db.prepare('SELECT * FROM exercises').get() as Record<string, unknown>;
    expect(row).toMatchObject({
      name: 'Barbell Back Squat',
      muscle_group_id: 'legs',
      muscle_group_name: 'Legs',
      description: 'Brace, then sit back.',
      equipment: 'Bar',
      measurement_kind: 'weight_reps',
      primary_muscles: null,
      secondary_muscles: null,
    });
  });

  test('a new exercise can store its muscles', () => {
    const db = databaseBefore(TAG);
    apply(db, TAG);
    db.prepare(
      `INSERT INTO muscle_groups (id, created_at, updated_at, deleted_at, name, sort_order)
       VALUES ('chest', ?, ?, NULL, 'Chest', 0)`,
    ).run(STAMP, STAMP);
    db.prepare(
      `INSERT INTO exercises
       (id, created_at, updated_at, deleted_at, name, muscle_group_id, description,
        equipment, measurement_kind, archived_at, primary_muscles, secondary_muscles)
       VALUES ('bench', ?, ?, NULL, 'Barbell Bench Press', 'chest', NULL, 'Barbell',
               'weight_reps', NULL, 'pectoralis_major', 'anterior_deltoid,triceps_brachii')`,
    ).run(STAMP, STAMP);

    const row = db.prepare('SELECT primary_muscles, secondary_muscles FROM exercises').get();
    expect(row).toEqual({
      primary_muscles: 'pectoralis_major',
      secondary_muscles: 'anterior_deltoid,triceps_brachii',
    });
  });
});
