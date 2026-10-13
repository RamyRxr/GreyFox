import type { ImageSource } from 'expo-image';
import { Image } from 'react-native';

import { LIBRARY_IMAGES } from '@/db/library-images';
import { libraryMediaKey } from '@/lib/library-media';

/**
 * What an `<Image>` shows for one of an exercise's pictures.
 *
 * A picture someone added is a file, shown from its path. A starting-library
 * picture is part of the app, stored as `library:<key>`, and shown from the
 * bundled image — no file on the phone at all (see `lib/library-media.ts`).
 *
 * A library key this build does not have — a backup restored from a newer
 * version of the app — gives `undefined`, and the screen shows its empty
 * placeholder rather than a broken image.
 */
export function mediaSource(uri: string): ImageSource | undefined {
  const key = libraryMediaKey(uri);
  return key === null ? { uri } : librarySource(key);
}

/**
 * A bundled picture as a bare address, with its size left off on purpose.
 *
 * These are drawn with `expo-image`, which decodes a picture at the size of
 * the box it sits in — a library picture is 512 px square and a card shows it
 * at about 40, so a group page of 142 cards would otherwise hold 150 MB of
 * full-size bitmaps for one column of thumbnails. But handed the `require`
 * number, `expo-image` looks the asset up itself, finds it is 512 × 512, and
 * on Android pins the decode to exactly that, so nothing is ever shrunk.
 * Passing the address alone is what lets the box decide. It is the same
 * address either way — Metro's URL while developing, the packaged resource's
 * name in a built app — so nothing else about loading changes.
 *
 * Kept per key so a card re-rendering hands the image the same object rather
 * than a new one that looks like a new picture.
 */
const resolved = new Map<string, ImageSource>();

function librarySource(key: string): ImageSource | undefined {
  const known = resolved.get(key);
  if (known) return known;
  const asset = LIBRARY_IMAGES[key];
  if (asset === undefined) return undefined;
  const source = { uri: Image.resolveAssetSource(asset).uri };
  resolved.set(key, source);
  return source;
}
