import { Directory, File, FileMode, Paths, type FileHandle } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { chunkLengths, isSafeMediaName } from '@/lib';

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
const MEDIA_FOLDERS: readonly string[] = ['exercise-media'];

const TABLE = 'backup_media';
/** Where a restore writes a folder before it replaces the live one. */
const STAGING_SUFFIX = '.restore';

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
      const bytes = length > 0 ? handle.readBytes(length) : new Uint8Array(0);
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
    const parts = backup.getEachSync<{ folder: string; name: string; bytes: Uint8Array }>(
      `SELECT folder, name, bytes FROM ${TABLE} ORDER BY folder, name, part`,
    );
    for (const part of parts) {
      const key = `${part.folder}/${part.name}`;
      if (key !== current) {
        current = key;
        handle?.close();
        handle = null;
        // Untrusted: a name from a backup file is checked before it becomes a path.
        if (!MEDIA_FOLDERS.includes(part.folder) || !isSafeMediaName(part.name)) continue;
        const file = new File(folder(part.folder + STAGING_SUFFIX), part.name);
        file.create();
        handle = file.open(FileMode.WriteOnly);
      }
      handle?.writeBytes(part.bytes);
    }
  } catch (cause) {
    handle?.close();
    discardStagedMedia();
    throw cause;
  }
  handle?.close();

  backup.execSync(`DROP TABLE ${TABLE}`);
  // Gives the space back: the restored database should be the size of the data.
  backup.execSync('VACUUM');
  return true;
}

/** Puts the staged folders in place of the live ones. After the database is swapped. */
export function swapInMedia(): void {
  for (const name of MEDIA_FOLDERS) {
    const staged = folder(name + STAGING_SUFFIX);
    if (!staged.exists) continue;
    const live = folder(name);
    if (live.exists) live.delete();
    staged.rename(name);
  }
}

/** Removes staging folders — left by a restore that failed, or never finished. */
export function discardStagedMedia(): void {
  for (const name of MEDIA_FOLDERS) {
    const staged = folder(name + STAGING_SUFFIX);
    if (staged.exists) staged.delete();
  }
}
