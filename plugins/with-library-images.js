/**
 * Copies the starting library's exercise pictures into the Android app itself.
 *
 * Why this exists: an EAS update may carry at most 1,000 assets, and the
 * library is 1,165 pictures. While they were `require`d from JavaScript, each
 * one was an asset of every update, so no update could be published at all.
 * Shipped inside the APK instead, they are part of the native app — like its
 * icon — and updates carry only the JavaScript. See
 * `src/features/gym/library-source.android.ts` for the side that reads them.
 *
 * Runs at prebuild, on EAS as well as locally. Copies exactly the pictures in
 * `src/db/library-image-keys.json` (written by `npm run make:library`), from
 * `db/exercises-dataset/images/<key>.webp` to the APK's `assets/library/`,
 * keeping their folders. Stops the build if a listed picture is missing,
 * because an APK without one would show the placeholder for it forever.
 *
 * Changing the pictures needs a new APK, not an update — and the app's
 * fingerprint knows it: `fingerprint.config.js` hashes the same list and
 * folder, so an update can never land on an APK missing what it shows.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const KEYS_FILE = path.join('src', 'db', 'library-image-keys.json');
const SOURCE_DIR = path.join('db', 'exercises-dataset', 'images');
const TARGET_DIR = path.join('app', 'src', 'main', 'assets', 'library');

/** What a key may look like: a folder the dataset has, then a plain file name. */
const KEY_SHAPE = /^(flat|muscles)\/[a-z0-9][a-z0-9-]*$/;

/**
 * Every copy to make, as `[from, to]` pairs. Pure, so it can be tested.
 *
 * Throws on a key of any other shape: the list is generated, but it becomes a
 * path, and a path is not the place to find out a key could climb out of it.
 */
function libraryImageCopies(keys, projectRoot, androidRoot) {
  return keys.map((key) => {
    if (typeof key !== 'string' || !KEY_SHAPE.test(key)) {
      throw new Error(`with-library-images: "${key}" is not a picture key`);
    }
    return [
      path.join(projectRoot, SOURCE_DIR, `${key}.webp`),
      path.join(androidRoot, TARGET_DIR, `${key}.webp`),
    ];
  });
}

function withLibraryImages(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const { projectRoot, platformProjectRoot } = modConfig.modRequest;
      const keys = JSON.parse(fs.readFileSync(path.join(projectRoot, KEYS_FILE), 'utf8'));
      const copies = libraryImageCopies(keys, projectRoot, platformProjectRoot);

      const missing = copies.filter(([from]) => !fs.existsSync(from));
      if (missing.length > 0) {
        throw new Error(
          `with-library-images: ${missing.length} listed picture(s) missing, e.g. ${missing[0][0]}`,
        );
      }

      // Replaced whole, so a picture dropped from the library leaves the APK too.
      fs.rmSync(path.join(platformProjectRoot, TARGET_DIR), { recursive: true, force: true });
      for (const [from, to] of copies) {
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(from, to);
      }
      return modConfig;
    },
  ]);
}

module.exports = withLibraryImages;
module.exports.libraryImageCopies = libraryImageCopies;
