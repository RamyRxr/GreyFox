import { join } from 'node:path';

/**
 * The config plugin that copies the library's pictures into the Android app.
 *
 * Its copy plan becomes file paths on a build machine, from a list nobody
 * reads by hand — so the plan is tested on its own: where each picture goes,
 * and that a key shaped like anything but a picture is refused rather than
 * turned into a path.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { libraryImageCopies } = require('../../../plugins/with-library-images.js') as {
  libraryImageCopies: (keys: unknown[], projectRoot: string, androidRoot: string) => [string, string][];
};

const PROJECT = join('project');
const ANDROID = join('project', 'android');

describe('libraryImageCopies', () => {
  test("copies each picture from the dataset into the APK's assets, keeping its folder", () => {
    expect(libraryImageCopies(['flat/bench-press-start', 'muscles/biceps-brachii'], PROJECT, ANDROID)).toEqual([
      [
        join(PROJECT, 'db', 'exercises-dataset', 'images', 'flat', 'bench-press-start.webp'),
        join(ANDROID, 'app', 'src', 'main', 'assets', 'library', 'flat', 'bench-press-start.webp'),
      ],
      [
        join(PROJECT, 'db', 'exercises-dataset', 'images', 'muscles', 'biceps-brachii.webp'),
        join(ANDROID, 'app', 'src', 'main', 'assets', 'library', 'muscles', 'biceps-brachii.webp'),
      ],
    ]);
  });

  test.each([
    ['a key that climbs out of the folder', 'flat/../../secrets'],
    ['a folder the dataset does not have', 'other/picture'],
    ['an absolute path', '/etc/passwd'],
    ['upper case', 'flat/Bench'],
    ['something that is not a string', 42],
  ])('refuses %s', (_label, key) => {
    expect(() => libraryImageCopies([key], PROJECT, ANDROID)).toThrow('is not a picture key');
  });

  test('accepts every key the library actually lists', () => {
    const keys = require('../library-image-keys.json') as string[];
    expect(() => libraryImageCopies(keys, PROJECT, ANDROID)).not.toThrow();
  });
});
