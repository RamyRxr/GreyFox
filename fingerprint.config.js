/**
 * What the app's native fingerprint covers beyond Expo's defaults.
 *
 * An EAS update only reaches APKs whose fingerprint matches its own. The
 * library's exercise pictures are copied into the APK at build time by
 * `plugins/with-library-images.js` — so the list of pictures and the pictures
 * themselves are part of the native app, and changing either must change the
 * fingerprint. Otherwise an update naming a new picture would reach an APK
 * that does not have it, and show a placeholder with no error anywhere.
 *
 * @type {import('expo/fingerprint').Config}
 */
module.exports = {
  extraSources: [
    { type: 'file', filePath: 'src/db/library-image-keys.json', reasons: ['libraryImages'] },
    { type: 'dir', filePath: 'db/exercises-dataset/images', reasons: ['libraryImages'] },
  ],
};
