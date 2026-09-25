/**
 * The two rules the media backup depends on that can be wrong in silence.
 *
 * Pure, so they are tested here rather than trusted to a phone: a chunking
 * slip loses the last bytes of every clip, and a name check that lets
 * `../` through writes a restored file anywhere the app can reach.
 */

/** How much of a file is read, and stored, at a time. */
export const BACKUP_CHUNK_BYTES = 1024 * 1024;

/**
 * The lengths a file of `size` bytes is stored in: full chunks, then the rest.
 *
 * Always at least one, so an empty file comes back as an empty file rather
 * than not at all.
 */
export function chunkLengths(size: number, chunk: number = BACKUP_CHUNK_BYTES): number[] {
  const lengths: number[] = [];
  let offset = 0;
  do {
    const length = Math.min(chunk, size - offset);
    lengths.push(length);
    offset += length;
  } while (offset < size);
  return lengths;
}

/**
 * Whether a file name from a backup is one this app could have written — a
 * row id and an extension — and so safe to write into a media folder.
 *
 * A backup is a file from outside the app. A name like `../SQLite/greyfox.db`
 * or one with a slash in it would place a "photo" somewhere no photo belongs.
 */
export function isSafeMediaName(name: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) && !name.includes('..');
}
