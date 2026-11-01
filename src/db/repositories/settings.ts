import { isNull } from 'drizzle-orm';

import { isLanguageSetting } from '@/i18n/languages';
import type { GraphView, Settings } from '@/types';
import { db } from '../client';
import { stamp } from '../entity';
import { settings } from '../schema';

/**
 * Preferences — exactly one row, written by the first-run seed.
 *
 * In the database rather than a key-value store so there is one file to back
 * up and one thing to restore. Splitting them would mean a backup that
 * restored your data but not your week-start.
 *
 * ## Why the row is cast rather than validated
 *
 * SQLite has no enums: `theme`, `default_graph_view` and `todo_mode` are `TEXT`
 * and `start_of_week` is `INTEGER`, so a read hands back `string` and `number`
 * where the app's type says `'dark'`, `GraphView`, `'simple' | 'matrix'` and
 * `0 | 1`. Nothing outside this app writes the file, and every write goes
 * through `updateSettings` below with those unions enforced by TypeScript — so
 * the narrowing is asserted here once, at the boundary, rather than defended at
 * every read.
 *
 * The one genuinely untrusted path is an imported backup, and `db/backup.ts`
 * checks that one by opening it — see the note there on why not with `zod`.
 * It is not this function's job.
 */
export function settingsQuery() {
  return db.select().from(settings).where(isNull(settings.deletedAt)).limit(1);
}

type SettingsRow = Awaited<ReturnType<typeof settingsQuery>>[number];

export function assembleSettings(row: SettingsRow): Settings {
  return {
    theme: row.theme as Settings['theme'],
    // A value from before `0016`, or a restored backup's, follows the phone
    // rather than being read as no language at all.
    language: isLanguageSetting(row.language) ? row.language : 'system',
    startOfWeek: row.startOfWeek as 0 | 1,
    defaultGraphView: row.defaultGraphView as GraphView,
    todoMode: row.todoMode as 'simple' | 'matrix',
    heightM: row.heightM,
    showHourTargets: row.showHourTargets,
    restTimerSeconds: row.restTimerSeconds,
    seededAt: row.seededAt,
    lastBackupAt: row.lastBackupAt,
    reminderEnabled: row.reminderEnabled,
    reminderMinutes: row.reminderMinutes,
  };
}

/**
 * Reads the row synchronously.
 *
 * `useLiveQuery` is effect-based, so its first render returns `[]` — and a
 * screen reading `settings.startOfWeek` off nothing would crash on launch.
 * The gate in `app/_layout.tsx` guarantees the seed has run before any screen
 * mounts, so the row is always there; this reads it directly for that first
 * frame and the subscription keeps it fresh afterwards.
 */
export function readSettings(): Settings {
  const rows = settingsQuery().all();
  if (rows.length === 0) {
    // Unreachable behind the gate. Loud rather than a guessed default, because
    // a silently invented week-start would move every weekly total by a day.
    // English on purpose: no one sees it, and `currentStrings()` reads this very
    // function to choose a language, so it could not be asked here.
    // i18n-ignore
    throw new Error('No settings row. The first-run seed did not complete.');
  }
  return assembleSettings(rows[0]);
}

export function updateSettings(patch: Partial<Settings>): void {
  const rows = db
    .select({ id: settings.id })
    .from(settings)
    .where(isNull(settings.deletedAt))
    .limit(1)
    .all();
  if (rows.length === 0) return;

  db.update(settings)
    .set({ ...patch, updatedAt: stamp() })
    .run();
}
