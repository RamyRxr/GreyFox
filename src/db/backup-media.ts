import { Directory, File, FileMode, Paths, type FileHandle } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { chunkLengths, isSafeMediaName } from '@/lib';
import { EXERCISE_MEDIA_FOLDER, FOOD_IMAGE_FOLDER } from './media-files';

/**
 * Photos and clips, carried inside the backup file.
 *
 * The database holds only a media file's *name* (trap 5 in `docs/principles.md`); the
 * file itself lives in the app's document directory. A backup of the database
 * alone therefore restored every exercise with its photos missing — the rows
 * said `3f9c….jpg` and the new phone had no such file, and nothing said so.
 *
 * ## Why inside the database, and not a zip beside it
 *
 * The share sheet takes one file, and a restore is handed back one file. A zip
 * needs a library this app does not have, and SQLite already stores bytes. So
 * the files ride in a `backup_media` table of the **backup copy** — never of the
 * live database — and are written back out when that copy is restored.
 *
 * ## Why in chunks
 *
 * A clip can run to a hundred megabytes. Reading it whole into memory to store
 * it as one value would hold all of it at once, on a phone. A megabyte at a
 * time through a file handle keeps the cost flat whatever the file is.
 */

/**
 * Every folder of the document directory whose files a row names. A new kind
 * of stored media is carried by adding its folder here.
 */
const MEDIA_FOLDERS: readonly string[] = [EXERCISE_MEDIA_FOLDER, FOOD_IMAGE_FOLDER];

const TABLE = 'backup_media';
/** Where a restore writes a folder before it replaces the live one. */
const STAGING_SUFFIX = '.restore';
/** Where a restore keeps the live folder until the whole restore has worked. */
const PREVIOUS_SUFFIX = '.previous';

function folder(name: string): Directory {
  return new Directory(Paths.document, name);
}

function hasPackedMedia(backup: SQLiteDatabase): boolean {
  return backup.getFirstSync<{ c: number }>(
    "SELECT count(*) AS c FROM sqlite_master WHERE type = 'table' AND name = ?",
    [TABLE],
  )?.c === 1;
}

/**
 * Copies every media file into `backup` — a copy of the database, never the
 * live one. Returns how many files it carried.
 */
export function packMedia(backup: SQLiteDatabase): number {
  backup.execSync(
    `CREATE TABLE ${TABLE} (
      folder TEXT NOT NULL,
      name TEXT NOT NULL,
      part INTEGER NOT NULL,
      bytes BLOB NOT NULL,
      PRIMARY KEY (folder, name, part)
    )`,
  );

  let files = 0;
  backup.withTransactionSync(() => {
    for (const name of MEDIA_FOLDERS) {
      const directory = folder(name);
      if (!directory.exists) continue;
      for (const entry of directory.list()) {
        if (!(entry instanceof File)) continue;
        packFile(backup, name, entry);
        files += 1;
      }
    }
  });
  return files;
}

function packFile(backup: SQLiteDatabase, folderName: string, file: File): void {
  const handle = file.open(FileMode.ReadOnly);
  try {
    chunkLengths(file.size).forEach((length, part) => {
      /*
        `readBytesSync`, not `readBytes`: since SDK 58 the plain one returns a
        Promise, and binding a Promise as a BLOB stores nothing of the file.
      */
      const bytes = length > 0 ? handle.readBytesSync(length) : new Uint8Array(0);
      backup.runSync(
        `INSERT INTO ${TABLE} (folder, name, part, bytes) VALUES (?, ?, ?, ?)`,
        [folderName, file.name, part, bytes],
      );
    });
  } finally {
    handle.close();
  }
}

/** How many media files a backup carries — 0 for one made before backups carried them. */
export function countPackedMedia(backup: SQLiteDatabase): number {
  if (!hasPackedMedia(backup)) return 0;
  return backup.getFirstSync<{ c: number }>(
    `SELECT count(*) AS c FROM ${TABLE} WHERE part = 0`,
  )?.c ?? 0;
}

/**
 * Writes a backup's media into staging folders beside the live ones, then
 * takes the table out of the backup, so what is restored is the database and
 * nothing more.
 *
 * Nothing live is touched: if this fails, the staging folders are removed and
 * the app is exactly as it was. Returns whether the backup carried media at
 * all — one made before it did leaves the live folders alone, since the rows
 * it restores still name those files.
 */
export function unpackMedia(backup: SQLiteDatabase): boolean {
  discardStagedMedia();
  if (!hasPackedMedia(backup)) return false;

  let handle: FileHandle | null = null;
  try {
    for (const name of MEDIA_FOLDERS) folder(name + STAGING_SUFFIX).create({ intermediates: true });

    let current = '';
    let expected = 0;
    const rows = backup.getEachSync<{ folder: string; name: string; part: number; bytes: Uint8Array }>(
      `SELECT folder, name, part, bytes FROM ${TABLE} ORDER BY folder, name, part`,
    );
    for (const row of rows) {
      const key = `${row.folder}/${row.name}`;
      if (key !== current) {
        current = key;
        expected = 0;
        handle?.close();
        handle = null;
        // Untrusted: a name from a backup file is checked before it becomes a path.
        if (MEDIA_FOLDERS.includes(row.folder) && isSafeMediaName(row.name)) {
          const file = new File(folder(row.folder + STAGING_SUFFIX), row.name);
          file.create();
          handle = file.open(FileMode.WriteOnly);
        }
      }
      // A missing part is a clip with a hole in it. Refused, rather than
      // restored as a file that is quietly corrupt.
      if (row.part !== expected) {
        /*
          Loaded here, not imported at the top: `i18n/current` reads the
          settings through the database client, and the client imports this
          file (through `database-file`) — a cycle that could hand the client
          a module not yet defined. Only a damaged backup needs these words.
        */
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { currentStrings } = require('@/i18n/current') as typeof import('@/i18n/current');
        throw new Error(currentStrings().data.backup.damagedMedia);
      }
      expected += 1;
      /*
        `writeBytesSync`, not `writeBytes`: since SDK 58 the plain one is
        asynchronous, and the handle is closed a line later — a restore would
        have written truncated photos and clips, with no error anywhere.
      */
      handle?.writeBytesSync(row.bytes);
    }
    handle?.close();
    handle = null;

    backup.execSync(`DROP TABLE ${TABLE}`);
    // Gives the space back: the restored database should be the size of the data.
    backup.execSync('VACUUM');
  } catch (cause) {
    handle?.close();
    discardStagedMedia();
    throw cause;
  }
  return true;
}

/**
 * Puts the staged folders in place of the live ones, after the database.
 *
 * **Set aside, not deleted.** Each live folder is renamed out of the way
 * first, so a failure part-way can put back exactly what was there — and does,
 * before rethrowing. `dropPreviousMedia` removes them once the whole restore
 * has worked. Only folders the backup carried are touched.
 */
export function swapInMedia(): void {
  try {
    for (const name of MEDIA_FOLDERS) {
      if (!folder(name + STAGING_SUFFIX).exists) continue;
      if (folder(name + PREVIOUS_SUFFIX).exists) folder(name + PREVIOUS_SUFFIX).delete();
      if (folder(name).exists) folder(name).rename(name + PREVIOUS_SUFFIX);
      folder(name + STAGING_SUFFIX).rename(name);
    }
  } catch (cause) {
    putBackMedia();
    throw cause;
  }
}

/** Undoes `swapInMedia`: every folder set aside goes back where it was. */
export function putBackMedia(): void {
  for (const name of MEDIA_FOLDERS) {
    if (!folder(name + PREVIOUS_SUFFIX).exists) continue;
    if (folder(name).exists) folder(name).delete();
    folder(name + PREVIOUS_SUFFIX).rename(name);
  }
}

/** The restore worked: the folders it set aside are no longer wanted. */
export function dropPreviousMedia(): void {
  for (const name of MEDIA_FOLDERS) {
    const previous = folder(name + PREVIOUS_SUFFIX);
    if (previous.exists) previous.delete();
  }
}

/** Removes staging folders — left by a restore that failed, or never finished. */
export function discardStagedMedia(): void {
  for (const name of MEDIA_FOLDERS) {
    const staged = folder(name + STAGING_SUFFIX);
    if (staged.exists) staged.delete();
  }
}

/**
 * Deletes every photo and clip the app holds — the live folders and anything
 * a restore staged or set aside — for "Delete all data".
 */
export function deleteEveryMediaFolder(): void {
  for (const name of MEDIA_FOLDERS) {
    for (const variant of [name, name + STAGING_SUFFIX, name + PREVIOUS_SUFFIX]) {
      const directory = folder(variant);
      if (directory.exists) directory.delete();
    }
  }
}
