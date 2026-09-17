import { Directory, File, Paths } from 'expo-file-system';
import { defaultDatabaseDirectory, openDatabaseSync } from 'expo-sqlite';
import * as Sharing from 'expo-sharing';

import { todayKey } from '@/lib';
import { sqlite } from './client';

/**
 * Export and restore — the only reason the data survives a broken phone.
 *
 * There is no server and no cloud copy. Uninstalling deletes every entry, every
 * exercise and every recorded route, and a lost phone takes the lot. This file
 * is the whole of the answer to that.
 *
 * ## Why the export is `VACUUM INTO` and not a file copy
 *
 * The database is open while the app runs, and SQLite keeps recent writes in a
 * write-ahead log beside the main file. Copying `greyfox.db` on its own can
 * therefore miss the last thing you typed, or capture a torn page mid-write —
 * and neither failure announces itself. `VACUUM INTO` asks SQLite to write a
 * consistent, fully checkpointed copy of the whole database to a new path. It
 * is the supported way to back up a live database.
 *
 * ## Why `zod` is not used here, although the roadmap said it would be
 *
 * The plan called for `zod` because an imported backup is the one genuinely
 * untrusted input this app has. That reasoning holds; the tool does not. A
 * backup is a **binary SQLite file**, not JSON, and a schema validator cannot
 * read one. What actually establishes that a file is a GreyFox backup is
 * opening it as a database and asking it — which is what `inspectBackup` below
 * does, and which also catches the case `zod` never could: a file that is
 * valid SQLite but is somebody else's app.
 */

const DATABASE_NAME = 'greyfox.db';

/** Tables whose absence means this is not a GreyFox database. */
const REQUIRED_TABLES = [
  'settings',
  'hour_categories',
  'hour_entries',
  'nutrition_fields',
  'meals',
  'exercises',
  'workouts',
  'cardio_sessions',
];

function databaseFile(name: string): File {
  return new File(new Directory(defaultDatabaseDirectory), name);
}

/**
 * Writes a consistent copy of the database and hands it to the share sheet.
 *
 * The copy goes to the cache directory rather than documents: once it has been
 * shared it is the OS's problem, and leaving a second full database inside the
 * app would quietly double its storage for no benefit.
 *
 * Returns the filename so the screen can say what was written, or `null` if the
 * platform has no share sheet at all.
 */
export async function exportBackup(): Promise<string | null> {
  if (!(await Sharing.isAvailableAsync())) return null;

  const name = `greyfox-${todayKey()}.db`;
  const target = new File(Paths.cache, name);
  if (target.exists) target.delete();

  // Single-quoted and with any quote in the path doubled — the path is built
  // here rather than taken from the user, but `VACUUM INTO` takes a string
  // literal and there is no bind parameter for it.
  const path = target.uri.replace('file://', '');
  sqlite.execSync(`VACUUM INTO '${path.replace(/'/g, "''")}'`);

  await Sharing.shareAsync(target.uri, {
    mimeType: 'application/x-sqlite3',
    dialogTitle: 'GreyFox backup',
  });

  return name;
}

export interface BackupSummary {
  hourEntries: number;
  meals: number;
  workouts: number;
  cardioSessions: number;
}

/**
 * Opens a candidate file and reports what is in it, or throws saying why not.
 *
 * Deliberately read-only and on a *copy*: nothing about the live database is
 * touched until the user has seen these numbers and agreed. Restoring a backup
 * replaces everything, so "are you sure" has to be answerable with facts rather
 * than a filename.
 */
export function inspectBackup(uri: string): BackupSummary {
  const staging = databaseFile('greyfox-restore.db');
  if (staging.exists) staging.delete();
  new File(uri).copySync(staging);

  const candidate = openDatabaseSync('greyfox-restore.db');
  try {
    const tables = candidate
      .getAllSync<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type='table'",
      )
      .map((row) => row.name);

    const missing = REQUIRED_TABLES.filter((name) => !tables.includes(name));
    if (missing.length > 0) {
      throw new Error(
        `This is not a GreyFox backup — it is missing ${missing.length} of the tables the app needs.`,
      );
    }

    const count = (table: string) =>
      candidate.getFirstSync<{ c: number }>(
        `SELECT count(*) AS c FROM ${table} WHERE deleted_at IS NULL`,
      )?.c ?? 0;

    return {
      hourEntries: count('hour_entries'),
      meals: count('meals'),
      workouts: count('workouts'),
      cardioSessions: count('cardio_sessions'),
    };
  } finally {
    candidate.closeSync();
  }
}

/**
 * Replaces the live database with the inspected copy.
 *
 * **The app must be restarted afterwards, and this cannot avoid that.** Every
 * screen holds queries against a connection that is about to be closed, and
 * `useLiveQuery` subscribes to a file that is about to be replaced underneath
 * it. Reopening without a restart would leave half the app reading the old
 * database and half the new one — which is worse than asking.
 *
 * The staging copy is moved into place rather than copied, so there is never a
 * moment where both exist and the wrong one could be opened next launch.
 */
export function applyBackup(): void {
  const staging = databaseFile('greyfox-restore.db');
  if (!staging.exists) {
    throw new Error('Nothing to restore — inspect a backup first.');
  }

  sqlite.closeSync();

  const live = databaseFile(DATABASE_NAME);
  if (live.exists) live.delete();
  staging.moveSync(live);
}

/** Drops the staged copy — for a restore the user thought better of. */
export function discardStagedBackup(): void {
  const staging = databaseFile('greyfox-restore.db');
  if (staging.exists) staging.delete();
}

/**
 * Opens the system file picker. `null` when the user backs out.
 *
 * Any file type, not `application/x-sqlite3`: Android reports a `.db` file's
 * type inconsistently depending on where it was stored, and a filter that
 * hides the backup someone is trying to restore is worse than one that lets
 * them pick the wrong thing — `inspectBackup` refuses that anyway, with a
 * reason.
 */
export async function pickBackupFile(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  return picked.canceled ? null : picked.result.uri;
}
