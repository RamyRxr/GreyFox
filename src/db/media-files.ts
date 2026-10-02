import { Directory, File, Paths } from 'expo-file-system';

import { fileExtension } from '@/lib';

/**
 * The folders the app keeps its own copies of photos and clips in, and the
 * file work every one of them shares.
 *
 * Inside the app's document directory, which survives app updates — unlike
 * the cache, which the phone empties whenever it wants to. Nothing here ever
 * touches the gallery: the picker hands over a file, the app copies it, and
 * from then on the two are unrelated. Deleting a photo from the gallery
 * leaves the app's copy, and deleting it in the app leaves the gallery's.
 *
 * A new folder also has to be added to `MEDIA_FOLDERS` in `backup-media.ts`,
 * or its files are left out of every backup.
 */

/** An exercise's photos and clips. */
export const EXERCISE_MEDIA_FOLDER = 'exercise-media';
/** A food's photo. */
export const FOOD_IMAGE_FOLDER = 'food-images';

/** A media folder, created the first time it is asked for. */
export function mediaFolder(folder: string): Directory {
  const directory = new Directory(Paths.document, folder);
  if (!directory.exists) directory.create({ intermediates: true });
  return directory;
}

/**
 * The full URI of a stored file, rebuilt from its name.
 *
 * **Resolved when it is read, never stored.** iOS changes the app's container
 * path between updates, so an absolute path written today points nowhere after
 * the next release — months later, with no error. Only the name is in the
 * database; this puts it back together against wherever the folder is now.
 */
export function mediaUri(folder: string, name: string): string {
  return new File(mediaFolder(folder), name).uri;
}

/**
 * Copies a picked file into `folder` as `baseName` plus its extension, and
 * returns the new file's name — the only thing the database keeps.
 *
 * The picker's own copy is then deleted when it sits in this app's cache,
 * which is where Android's picker puts it. Left there, every clip attached
 * would be stored twice until the phone got round to clearing the cache. A
 * file anywhere else is not the app's to delete, so it is left alone.
 */
export function copyIntoFolder(
  source: string,
  folder: string,
  baseName: string,
  fallbackExtension: string,
): string {
  const picked = new File(source);
  const name = `${baseName}${fileExtension(picked.name, fallbackExtension)}`;
  picked.copySync(new File(mediaFolder(folder), name));

  if (source.startsWith(Paths.cache.uri)) {
    try {
      picked.delete();
    } catch {
      // Tidying only: the copy is made, and the cache is the phone's to clear.
    }
  }
  return name;
}

/** Whether a file is there to be read — false, not a throw, for a URI it cannot open. */
export function fileExists(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/** Deletes a stored file, if it is still there. */
export function deleteFromFolder(folder: string, name: string): void {
  const file = new File(mediaFolder(folder), name);
  if (file.exists) file.delete();
}
