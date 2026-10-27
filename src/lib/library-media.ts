/**
 * Pictures that ship inside the app, as an exercise's media refers to them.
 *
 * A photo someone adds is copied into the app's own folder and its row stores
 * the file's name. The starting library's pictures are not copied anywhere:
 * they are part of the app already, so copying them would keep every picture
 * twice on the phone and pack all of them into every backup. Their rows store
 * `library:` and the picture's key instead (`library:flat/bench-press-start`),
 * and the screens turn that key back into the bundled picture.
 *
 * Kept pure so the one rule that must never go wrong — a library picture is
 * not a file, so it is never copied, opened as a path or deleted — is tested.
 */

const PREFIX = 'library:';

/** The stored name for the library picture with this key. */
export function libraryMediaName(key: string): string {
  return `${PREFIX}${key}`;
}

/** The library key a stored name refers to, or `null` for an ordinary file. */
export function libraryMediaKey(name: string): string | null {
  return name.startsWith(PREFIX) ? name.slice(PREFIX.length) : null;
}

/**
 * An exercise's media split in two: the movement, and the muscles it works.
 *
 * The starting library gives each exercise its movement pictures and then a
 * picture of each main muscle (`library:muscles/…`), all as ordinary media,
 * and anything added later lands after them. Shown as stored, a photo you
 * took of your own setup sat behind the anatomy. Split, the movement — the
 * library's and yours, in their order — comes first and the muscles after.
 */
export function splitMusclePictures<M extends { uri: string }>(
  media: readonly M[],
): { movement: M[]; muscles: M[] } {
  const isMuscle = (item: M) => libraryMediaKey(item.uri)?.startsWith('muscles/') ?? false;
  return {
    movement: media.filter((item) => !isMuscle(item)),
    muscles: media.filter(isMuscle),
  };
}
