import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0008_set_parts` — the column that lets a set hold two weights.
 *
 * Migrations here are permanent in a way a server's are not. There is no
 * staging database and no reset: this replays on a phone holding every session
 * Ramy has ever logged, and if it is wrong the sets are wrong from then on.
 * See "Migrations are permanent" in docs/principles.md.
 *
 * Two things have to hold, and both are silent when they do not. The column
 * has to arrive with a default, because every existing row has to *become*
 * part one of its own set rather than a row with no part — and a null there
 * would group into nothing and erase the set. And the numbering has to survive
 * a round trip, because `part_number` is what stops a dropped set counting as
 * two sets everywhere in the app.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');

const STAMP = '2026-09-20T10:00:00.000Z';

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

/** A set row as a build before 0008 would have written it — no part number. */
function insertLegacySet(
  db: DatabaseSync,
  id: string,
  setNumber: number,
  reps: number,
  weightKg: number,
): void {
  db.prepare(
    `INSERT INTO workout_sets
     (id, created_at, updated_at, deleted_at, workout_exercise_id, set_number,
      reps, weight_kg)
     VALUES (?, ?, ?, NULL, 'we1', ?, ?, ?)`,
  ).run(id, STAMP, STAMP, setNumber, reps, weightKg);
}

let db: DatabaseSync;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  /*
    Off, because this is about one column rather than about referential
    integrity: seeding a set otherwise means seeding a workout, an exercise,
    a muscle group and a measurement option first, none of which this
    migration touches.
  */
  db.exec('PRAGMA foreign_keys = OFF');
  for (const file of migrationsBefore('0008')) apply(db, file);
});

afterEach(() => db.close());

describe('0008 adds part_number without touching existing sets', () => {
  it('gives every row written before it part one', () => {
    insertLegacySet(db, 's1', 1, 8, 60);
    insertLegacySet(db, 's2', 2, 6, 60);

    apply(db, '0008_set_parts.sql');

    const rows = db
      .prepare('SELECT id, set_number, part_number FROM workout_sets ORDER BY set_number')
      .all() as { id: string; set_number: number; part_number: number }[];

    expect(rows).toEqual([
      { id: 's1', set_number: 1, part_number: 1 },
      { id: 's2', set_number: 2, part_number: 1 },
    ]);
  });

  it('leaves the reps and the weight exactly as they were', () => {
    insertLegacySet(db, 's1', 1, 8, 77.5);

    apply(db, '0008_set_parts.sql');

    const row = db
      .prepare('SELECT reps, weight_kg FROM workout_sets WHERE id = ?')
      .get('s1') as { reps: number; weight_kg: number };

    expect(row).toEqual({ reps: 8, weight_kg: 77.5 });
  });

  it('defaults part_number for a row inserted without one', () => {
    apply(db, '0008_set_parts.sql');
    insertLegacySet(db, 's1', 1, 8, 60);

    const row = db
      .prepare('SELECT part_number FROM workout_sets WHERE id = ?')
      .get('s1') as { part_number: number };

    expect(row.part_number).toBe(1);
  });

  it('stores two parts against one set number', () => {
    apply(db, '0008_set_parts.sql');

    // 8 x 14 kg straight into 4 x 12 kg: one set, two rows.
    db.prepare(
      `INSERT INTO workout_sets
       (id, created_at, updated_at, deleted_at, workout_exercise_id, set_number,
        part_number, reps, weight_kg)
       VALUES ('p1', ?, ?, NULL, 'we1', 1, 1, 8, 14),
              ('p2', ?, ?, NULL, 'we1', 1, 2, 4, 12)`,
    ).run(STAMP, STAMP, STAMP, STAMP);

    const rows = db
      .prepare(
        `SELECT set_number, part_number, reps, weight_kg FROM workout_sets
         ORDER BY set_number, part_number`,
      )
      .all() as { set_number: number; part_number: number; weight_kg: number }[];

    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((row) => row.set_number)).size).toBe(1);
    expect(rows.map((row) => row.part_number)).toEqual([1, 2]);
    // Performed order: the heavy part first, the drop after it.
    expect(rows.map((row) => row.weight_kg)).toEqual([14, 12]);
  });

  it('builds the index the ordered read depends on', () => {
    apply(db, '0008_set_parts.sql');

    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'workout_sets'")
      .all() as { name: string }[];

    expect(indexes.map((row) => row.name)).toContain('ix_workout_sets_entry');
  });

  it('replays on a database that has never held a set', () => {
    expect(() => apply(db, '0008_set_parts.sql')).not.toThrow();
  });
});
