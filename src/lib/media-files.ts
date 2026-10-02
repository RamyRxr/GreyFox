import { isSafeMediaName } from './backup-files';

/**
 * The rules for photos and clips the app keeps its own copy of.
 *
 * Pure, so the decisions that would otherwise go wrong in silence are tested
 * here: which file a stored name means, when a picked image still has to be
 * copied in, and what a copy is called. The copying itself is in
 * `db/media-files.ts`.
 *
 * The rule they serve is trap 5 in `docs/principles.md`: the image picker hands
 * back a temporary file, so the app copies it into its own folder and writes
 * down only the copy's name. The gallery and the app never share a file
 * after that — deleting a photo from either one leaves the other's alone.
 */

/**
 * The extension a copy keeps, so the phone and the image loader can still
 * tell what the file is — or `fallback` when the name has none worth keeping.
 *
 * Strict on purpose. The copy's name has to pass `isSafeMediaName`, or a
 * restore refuses the file and the photo is missing on the new phone with
 * nothing said. A picked file called `IMG 4.JPG?x=1` would have carried its
 * odd characters straight into the name.
 */
export function fileExtension(name: string, fallback: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return fallback;
  const extension = name.slice(dot).toLowerCase();
  return /^\.[a-z0-9]{1,5}$/.test(extension) ? extension : fallback;
}

/** What saving a form's image means, worked out from the URI the form holds. */
export type ImagePlan =
  /** No image: the form never had one, or it was removed. */
  | { kind: 'none' }
  /** The app's own copy, unchanged — the form is showing what was stored. */
  | { kind: 'stored'; name: string }
  /** Something just picked, which has to be copied in before it is kept. */
  | { kind: 'copy'; source: string };

/**
 * Tells a newly picked image from the one already stored.
 *
 * A form shows a stored image through its full URI inside `folderUri`, so a
 * URI found there is the existing copy and is kept as it is. Anything else
 * came from the picker. Only a file directly inside the folder counts, with a
 * name the app could have written — a path that merely starts the same way is
 * treated as new and copied, which is the safe mistake to make.
 */
export function planImage(uri: string | null, folderUri: string): ImagePlan {
  if (uri === null || uri === '') return { kind: 'none' };
  const prefix = folderUri.endsWith('/') ? folderUri : `${folderUri}/`;
  if (uri.startsWith(prefix)) {
    const name = uri.slice(prefix.length);
    if (isSafeMediaName(name)) return { kind: 'stored', name };
  }
  return { kind: 'copy', source: uri };
}

/**
 * Whether a stored value is the name of the app's own copy, rather than a
 * full path written before photos were copied in.
 *
 * Food photos used to store the picker's temporary path itself. Those rows
 * are still on phones, and this is how the launch finds them.
 */
export function isStoredFileName(value: string): boolean {
  return isSafeMediaName(value);
}
