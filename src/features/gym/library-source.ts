import { Image } from 'react-native';

import { LIBRARY_IMAGES } from '@/db/library-images';

/**
 * Where a starting-library picture is loaded from — everywhere but Android.
 *
 * Android has its own file, `library-source.android.ts`, which Metro picks in
 * place of this one: there the pictures are inside the APK and this
 * `require` map must not be in the bundle at all (see that file for why).
 * Here, until iOS has its own pass, they are still bundled images.
 *
 * The address alone, with no size, for the reason `media-source.ts` gives.
 * `undefined` for a key this build does not have.
 */
export function libraryImageUri(key: string): string | undefined {
  const asset = LIBRARY_IMAGES[key];
  return asset === undefined ? undefined : Image.resolveAssetSource(asset)?.uri;
}
