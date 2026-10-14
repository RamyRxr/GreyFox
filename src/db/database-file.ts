import { Directory, File, Paths } from 'expo-file-system';
import { defaultDatabaseDirectory } from 'expo-sqlite';

import {
  deleteEveryMediaFolder, discardStagedMedia, dropPreviousMedia, putBackMedia, swapInMedia,
} from './backup-media';
import {
  ERASE_MARKER, fileUriFromPath, isExportFileName, restoreRecovery, sqliteFiles,
} from '@/lib';

/**
 * The database's files, and replacing them without ever having none.
 *
 * A restore swaps the live database for another. Deleting the live one and
 * then moving the new one in leaves a moment with neither — and a failure or
 * a killed app in that moment is every entry gone, on a phone that is the
 * only copy. So the live file is **set aside** instead, the new one moved in,
 * and the old one deleted only once everything has worked.
 *
 * Kept apart from `client.ts` and `backup.ts` because the launch has to call
 * `recoverInterruptedRestore` before the database is opened, and this must
 * not import the open database to do it.
 */

export const DATABASE_NAME = 'greyfox.db';
/** A picked backup, staged for inspection and then restored. */
export const RESTORE_NAME = 'greyfox-restore.db';
/** Where a restore keeps the live database until the restore has worked. */
const PREVIOUS_NAME = 'greyfox-previous.db';
/** The copy an export builds beside the database, before it moves to the cache. */
export const EXPORT_NAME = 'greyfox-export.db';

/** SQLite's folder as the URI `expo-file-system` needs — see `fileUriFromPath`. */
const DATABASE_DIRECTORY = fileUriFromPath(defaultDatabaseDirectory);

export function databaseFile(name: string): File {
  return new File(DATABASE_DIRECTORY, name);
}

/** The same file as a plain path, for SQL that names a file itself (`VACUUM INTO`). */
export function databasePath(name: string): string {
  return `${defaultDatabaseDirectory}/${name}`;
}

/** Sets the live database aside and moves the restored one into its place. Connection closed first. */
export function swapInDatabase(): void {
  if (databaseFile(PREVIOUS_NAME).exists) databaseFile(PREVIOUS_NAME).delete();
  if (databaseFile(DATABASE_NAME).exists) databaseFile(DATABASE_NAME).rename(PREVIOUS_NAME);
  databaseFile(RESTORE_NAME).rename(DATABASE_NAME);
}

/** Undoes `swapInDatabase`: the database that was set aside goes back. */
export function putBackDatabase(): void {
  if (!databaseFile(PREVIOUS_NAME).exists) return;
  if (databaseFile(DATABASE_NAME).exists) databaseFile(DATABASE_NAME).delete();
  databaseFile(PREVIOUS_NAME).rename(DATABASE_NAME);
}

/** The restore worked: what it set aside is no longer wanted. */
export function dropPrevious(): void {
  if (databaseFile(PREVIOUS_NAME).exists) databaseFile(PREVIOUS_NAME).delete();
  dropPreviousMedia();
}

/**
 * Finishes or undoes a restore the app was closed in the middle of. Called
 * at launch, before the database is opened; on a normal launch it finds
 * nothing to do but check. Which of the three it does is `restoreRecovery`,
 * where each case is explained and tested.
 *
 * **Putting the database back is allowed to throw, and nothing else is.** If
 * it failed and the launch went on, opening would create an empty database
 * beside the set-aside one — and the next launch, seeing both, would "finish"
 * the restore and delete the real data. A launch that stops is recoverable;
 * that is not. Finishing and tidying are best effort: a clip left in staging
 * is worth less than an app that opens.
 *
 * **Not being able to look is not a reason to stop.** If the files cannot even
 * be checked, nothing is moved on a guess and the app opens as it would have
 * without this. The check failing is how this shipped once — every launch
 * crashed on it — and a safety net must not be the thing that breaks the app.
 */
export function recoverInterruptedRestore(): void {
  let plan: ReturnType<typeof restoreRecovery>;
  try {
    plan = restoreRecovery(databaseFile(PREVIOUS_NAME).exists, databaseFile(DATABASE_NAME).exists);
  } catch {
    return;
  }

  switch (plan) {
    case 'putBack':
      putBackDatabase();
      bestEffort(putBackMedia);
      bestEffort(discardStagedMedia);
      return;
    case 'finish':
      bestEffort(swapInMedia);
      bestEffort(dropPrevious);
      return;
    case 'tidy':
      // Folders a finished or abandoned restore left behind, so they do not hold storage forever.
      bestEffort(dropPreviousMedia);
      bestEffort(discardStagedMedia);
  }
}

/**
 * Records that everything is to be deleted — the first step of "Delete all
 * data", taken before anything is touched. See `finishPendingErase`.
 */
export function markForErase(): void {
  const marker = databaseFile(ERASE_MARKER);
  if (!marker.exists) marker.create();
  marker.write(new Date().toISOString());
}

/**
 * Deletes everything the app keeps, if a "Delete all data" asked for it and
 * has not finished: every database file (live, staged, set aside, an export's
 * draft, each with every name SQLite can leave beside it), every photo and
 * clip, and the exports still in the cache. The marker goes last, so it stays until all of
 * it is gone.
 *
 * Called at launch, before the database is opened, and by the deletion itself
 * once its connection is closed. **Never throws.** A step that fails leaves the
 * marker for the next launch to try again; meanwhile the app opens what is
 * left, which is better than an app that will not open — the same rule as
 * `recoverInterruptedRestore`.
 */
export function finishPendingErase(): void {
  try {
    if (!databaseFile(ERASE_MARKER).exists) return;
    for (const name of [DATABASE_NAME, RESTORE_NAME, PREVIOUS_NAME, EXPORT_NAME]) {
      for (const file of sqliteFiles(name)) {
        if (databaseFile(file).exists) databaseFile(file).delete();
      }
    }
    deleteEveryMediaFolder();
    for (const entry of new Directory(Paths.cache).list()) {
      if (entry instanceof File && isExportFileName(entry.name)) entry.delete();
    }
    databaseFile(ERASE_MARKER).delete();
  } catch {
    // The marker stays; the next launch finishes the job.
  }
}

function bestEffort(step: () => void): void {
  try {
    step();
  } catch {
    // Left for the next launch to try again; see above for why this may not stop this one.
  }
}
