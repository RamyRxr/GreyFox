import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { categoryColors, dataPalette } from '@/theme';

/**
 * The colour remap in `0007_remap_palette_colours`.
 *
 * Wrong in total silence. A category's colour is a **column**, written when
 * the row was created, and nothing in the theme file reaches it afterwards —
 * so if this migration does not fire, a phone that has been in use keeps the
 * old teal and pink while anything created afterwards comes out in the new
 * hues, and the app shows two palettes on one chart. Nothing throws. Nobody
 * finds out until they look at the Home screen and it is subtly wrong.
 *
 * The other suite replays every migration and *then* inserts, which cannot
 * test this: the rows have to exist, carrying the old literals, before 0007
 * runs. So this one replays up to 0006, seeds a database as it would have
 * looked, and then applies 0007 alone.
 */

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'drizzle');

const STAMP = '2026-09-16T10:00:00.000Z';

/** Every old-palette hex, and the slot each one is supposed to land on. */
const REMAP: [old: string, next: string][] = [
  ['#9184d9', '#3987e5'],
  ['#7ab8b0', '#199e70'],
  ['#7a9fd9', '#3987e5'],
  ['#d98fa8', '#d55181'],
  ['#d9b784', '#c98500'],
];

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

let db: DatabaseSync;

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  for (const file of migrationsBefore('0007')) apply(db, file);

  REMAP.forEach(([old], index) => {
    db.prepare(
      `INSERT INTO hour_categories
       (id, created_at, updated_at, deleted_at, name, color, target_hours_per_day,
        show_on_graph, show_target_on_graph, sort_order, archived_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(`cat-${index}`, STAMP, STAMP, null, `Category ${index}`, old, null, 1, 1, index, null);

    db.prepare(
      `INSERT INTO nutrition_fields
       (id, created_at, updated_at, deleted_at, name, unit, color, daily_target,
        show_on_graph, show_target_on_graph, sort_order, archived_at, show_on_today)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(`fld-${index}`, STAMP, STAMP, null, `Field ${index}`, 'g', old, null, 1, 1, index, null, 1);
  });
});

afterEach(() => db.close());

const colourOf = (table: string, id: string) =>
  (db.prepare(`SELECT color FROM ${table} WHERE id = ?`).get(id) as { color: string }).color;

describe('0007 remaps stored colours onto the new palette', () => {
  test('leaves the old hexes in place until it runs', () => {
    expect(colourOf('hour_categories', 'cat-0')).toBe('#9184d9');
  });

  test.each(REMAP)('maps %s to %s on hour categories', (old, next) => {
    apply(db, '0007_remap_palette_colours.sql');
    const at = REMAP.findIndex(([hex]) => hex === old);
    expect(colourOf('hour_categories', `cat-${at}`)).toBe(next);
  });

  test.each(REMAP)('maps %s to %s on nutrition fields', (old, next) => {
    apply(db, '0007_remap_palette_colours.sql');
    const at = REMAP.findIndex(([hex]) => hex === old);
    expect(colourOf('nutrition_fields', `fld-${at}`)).toBe(next);
  });

  /*
    The point of the whole exercise: a row created before the change and one
    created after must be indistinguishable. `categoryColors` is what a new
    one gets, so every remapped colour has to be somewhere in that system.
  */
  test('every remapped colour is a real slot of the new palette', () => {
    apply(db, '0007_remap_palette_colours.sql');
    for (const [, next] of REMAP) {
      expect(dataPalette as readonly string[]).toContain(next);
    }
  });

  test('the colours a new category gets are all in the palette too', () => {
    for (const colour of categoryColors) {
      expect(dataPalette as readonly string[]).toContain(colour);
    }
  });

  /*
    A colour the user picked themselves is not ours to change. Only the five
    literals the app itself wrote are remapped.
  */
  test('leaves a colour that was never part of the old palette alone', () => {
    db.prepare(
      `INSERT INTO hour_categories
       (id, created_at, updated_at, deleted_at, name, color, target_hours_per_day,
        show_on_graph, show_target_on_graph, sort_order, archived_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run('cat-own', STAMP, STAMP, null, 'Mine', '#123456', null, 1, 1, 99, null);

    apply(db, '0007_remap_palette_colours.sql');

    expect(colourOf('hour_categories', 'cat-own')).toBe('#123456');
  });

  test('is safe to replay, because it matches on the old hex', () => {
    apply(db, '0007_remap_palette_colours.sql');
    apply(db, '0007_remap_palette_colours.sql');
    expect(colourOf('hour_categories', 'cat-1')).toBe('#199e70');
  });
});
