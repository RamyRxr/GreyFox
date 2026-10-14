/**
 * The names "Delete all data" has to know, kept pure so they are tested.
 *
 * Getting one wrong is silent in the worst way: the screen says everything
 * was deleted, and some of it was not.
 */

/**
 * The file a confirmed "Delete all data" leaves in the database folder.
 *
 * While it exists, the deletion is not finished: every launch finishes it
 * before the database is opened, so a phone switched off halfway through
 * still ends up empty rather than half-deleted.
 */
export const ERASE_MARKER = 'greyfox-erase';

/**
 * A SQLite database's own file and the ones SQLite keeps beside it.
 *
 * The `-wal` file is where the latest writes live until SQLite folds them into
 * the main file. Deleting `greyfox.db` and leaving it would leave the last
 * things logged on the phone — and a database created later under the same
 * name could even read them back as its own.
 */
export function sqliteFiles(name: string): string[] {
  return [name, `${name}-wal`, `${name}-shm`, `${name}-journal`];
}

/** What an export is called: `greyfox-2026-10-14.db`. Built and recognised here, in one place. */
export function exportFileName(dateKey: string): string {
  return `greyfox-${dateKey}.db`;
}

/** Whether a file in the cache is an export this app wrote — and nothing else. */
export function isExportFileName(name: string): boolean {
  return /^greyfox-\d{4}-\d{2}-\d{2}\.db$/.test(name);
}
