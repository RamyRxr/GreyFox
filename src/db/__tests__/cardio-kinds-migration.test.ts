import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `0010_cardio_kinds` — every activity gets a calorie model, every fix gets a
 * moving-time offset, and the four default activities reach existing installs.
 *
 * The data half of this migration runs once, on a phone that already has
 * types the user named themselves. Getting it wrong is silent in both
 * directions: a missing default is simply absent from the picker, and a
 * duplicated one sits there twice forever. So both halves are replayed here
 * against real SQLite, from a database shaped like one before the upgrade.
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

/** The settings row a first-run seed leaves behind. */
function markSeeded(db: DatabaseSync): void {
  db.prepare(
    `INSERT INTO settings
     (id, created_at, updated_at, deleted_at, theme, language, start_of_week,
      default_graph_view, todo_mode, show_hour_targets, rest_timer_seconds, seeded_at)
     VALUES ('s', ?, ?, NULL, 'dark', 'English', 1, 'week', 'simple', 1, 90, ?)`,
  ).run(STAMP, STAMP, STAMP);
}

/** A type as a build before 0010 wrote it — no kind. */
function insertType(
  db: DatabaseSync,
  id: string,
  name: string,
  sortOrder: number,
  isDefault = false,
): void {
  db.prepare(
    `INSERT INTO cardio_types
     (id, created_at, updated_at, deleted_at, name, description, is_default,
      weekly_distance_goal_m, weekly_session_goal, sort_order, archived_at)
     VALUES (?, ?, ?, NULL, ?, NULL, ?, NULL, NULL, ?, NULL)`,
  ).run(id, STAMP, STAMP, name, isDefault ? 1 : 0, sortOrder);
}

interface TypeRow {
  id: string;
  name: string;
  kind: string;
  description: string | null;
  is_default: number;
  sort_order: number;
}

function types(db: DatabaseSync): TypeRow[] {
  return db
    .prepare('SELECT id, name, kind, description, is_default, sort_order FROM cardio_types ORDER BY sort_order')
    .all() as unknown as TypeRow[];
}

function kindOf(db: DatabaseSync, name: string): string | undefined {
  return types(db).find((row) => row.name === name)?.kind;
}

let db: DatabaseSync;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const file of migrationsBefore('0010')) apply(db, file);
});

afterEach(() => db.close());

describe('0010 gives every existing activity a kind from its name', () => {
  beforeEach(() => {
    markSeeded(db);
    // The seeded pair, and every name the add-activity presets offer.
    insertType(db, 'walk', 'Walking', 0, true);
    insertType(db, 'run', 'Running', 1, true);
    insertType(db, 'ride', 'Ride Bike', 2);
    insertType(db, 'sand', 'Sand Beach Running', 3);
    insertType(db, 'hike', 'Hiking', 4);
    insertType(db, 'swim', 'Swimming', 5);
    insertType(db, 'rope', 'Jump Rope', 6);
    insertType(db, 'mtb', 'Mountain bike', 7);
    apply(db, '0010_cardio_kinds.sql');
  });

  it('maps the obvious ones', () => {
    expect(kindOf(db, 'Walking')).toBe('walking');
    expect(kindOf(db, 'Running')).toBe('running');
    expect(kindOf(db, 'Ride Bike')).toBe('cycling');
  });

  it('files rough ground before running, so a sand run is not a road run', () => {
    expect(kindOf(db, 'Sand Beach Running')).toBe('trail');
    expect(kindOf(db, 'Hiking')).toBe('trail');
  });

  it('files a mountain bike as a ride, not as rough ground', () => {
    expect(kindOf(db, 'Mountain bike')).toBe('cycling');
  });

  it('leaves anything unclear on walking, the lowest estimate', () => {
    expect(kindOf(db, 'Swimming')).toBe('walking');
    expect(kindOf(db, 'Jump Rope')).toBe('walking');
  });

  /*
    The user already has a walk, a run, a ride and two rough-ground types, so
    none of the four defaults is missing — adding them would be duplicates.
  */
  it('adds no default the user already has an activity for', () => {
    expect(types(db)).toHaveLength(8);
  });

  it('gives the seeded pair the description a fresh install has', () => {
    const walking = types(db).find((row) => row.name === 'Walking');
    expect(walking?.description).toBe('Easy pace on flat ground');
  });
});

describe('0010 adds the defaults that are missing', () => {
  beforeEach(() => {
    markSeeded(db);
    insertType(db, 'walk', 'Walking', 0, true);
    insertType(db, 'run', 'Running', 1, true);
    apply(db, '0010_cardio_kinds.sql');
  });

  it('adds Trail running and Cycling after the existing two', () => {
    expect(types(db).map((row) => [row.name, row.kind, row.sort_order])).toEqual([
      ['Walking', 'walking', 0],
      ['Running', 'running', 1],
      ['Trail running', 'trail', 2],
      ['Cycling', 'cycling', 3],
    ]);
  });

  it('marks them as defaults, with descriptions and real UUIDs', () => {
    const added = types(db).filter((row) => row.sort_order >= 2);
    for (const row of added) {
      expect(row.is_default).toBe(1);
      expect(row.description).toBeTruthy();
      expect(row.id).toMatch(UUID_V4);
    }
  });

  /*
    A migration only ever runs once, but the data steps are written so that a
    second pass would change nothing — the property that stops a retried or
    replayed upgrade from doubling the list.
  */
  it('changes nothing if its data steps run a second time', () => {
    const dataSteps = readFileSync(join(MIGRATIONS_DIR, '0010_cardio_kinds.sql'), 'utf8')
      .split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter((statement) => statement.includes('UPDATE') || statement.includes('INSERT'));
    const before = types(db).map((row) => row.name);
    for (const statement of dataSteps) db.exec(statement);
    expect(types(db).map((row) => row.name)).toEqual(before);
  });
});

describe('0010 on a database that has never been seeded', () => {
  /*
    On a fresh install migrations run before the first-run seed, and the seed
    creates the four itself. Inserting them here as well would give a fresh
    install eight activities.
  */
  it('adds nothing, leaving the defaults to the seed', () => {
    apply(db, '0010_cardio_kinds.sql');
    expect(types(db)).toHaveLength(0);
  });
});

describe('0010 on the track points', () => {
  it('leaves existing points on segment 0 with no moving time', () => {
    markSeeded(db);
    insertType(db, 'run', 'Running', 0, true);
    db.prepare(
      `INSERT INTO cardio_sessions
       (id, created_at, updated_at, deleted_at, cardio_type_id, session_date, status,
        started_at, ended_at, title, duration_seconds, distance_m, calories, notes,
        target_distance_m, target_duration_seconds, target_calories, target_pace_s_per_km)
       VALUES ('s1', ?, ?, NULL, 'run', '2026-09-20', 'completed', ?, ?, NULL, 600, 1500,
               NULL, NULL, NULL, NULL, NULL, NULL)`,
    ).run(STAMP, STAMP, STAMP, STAMP);
    db.prepare(
      `INSERT INTO cardio_track_points
       (id, created_at, updated_at, deleted_at, session_id, recorded_at, latitude,
        longitude, altitude_m, accuracy_m, speed_mps)
       VALUES ('p1', ?, ?, NULL, 's1', ?, 51.5, -0.12, NULL, 5, NULL)`,
    ).run(STAMP, STAMP, STAMP);

    apply(db, '0010_cardio_kinds.sql');

    const row = db.prepare('SELECT segment, moving_seconds FROM cardio_track_points').get();
    expect(row).toEqual({ segment: 0, moving_seconds: null });
  });

  it('replays on a database that has never held a session', () => {
    expect(() => apply(db, '0010_cardio_kinds.sql')).not.toThrow();
  });
});
