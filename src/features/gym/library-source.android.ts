import keys from '@/db/library-image-keys.json';

/**
 * Where a starting-library picture is loaded from, on Android: the APK itself.
 *
 * **Why not `require`, as everything else.** Every `require`d image is an
 * asset of every EAS update, and an update may carry at most 1,000 assets.
 * The library alone is 1,165 pictures, so with them `require`d no JavaScript
 * fix could reach a phone at all. They never change between updates anyway —
 * they are part of the app the way its icon is.
 *
 * So the config plugin `plugins/with-library-images.js` copies them into the
 * APK's `assets/library/` folder at build time, and they are read from there:
 * `file:///android_asset/…` is the address Android's asset folder answers to,
 * and Glide, which `expo-image` draws with on Android, reads it directly.
 * Metro picks this file in place of `library-source.ts`, so the `require` map
 * there never reaches an Android bundle.
 *
 * `undefined` for a key this build does not have — a backup restored from a
 * newer version of the app — and the screen shows its placeholder.
 */
const shipped = new Set<string>(keys);

export function libraryImageUri(key: string): string | undefined {
  return shipped.has(key) ? `file:///android_asset/library/${key}.webp` : undefined;
}
