import { libraryMediaKey, libraryMediaName } from '../library-media';

/**
 * A library picture is part of the app, not a file. Treating one as a file
 * would try to delete it or open a path that does not exist; treating a file
 * as a library picture would hide a photo someone took. Both are silent.
 */
describe('library media names', () => {
  it('round-trips a key through the stored name', () => {
    const name = libraryMediaName('flat/bench-press-start');
    expect(name).toBe('library:flat/bench-press-start');
    expect(libraryMediaKey(name)).toBe('flat/bench-press-start');
  });

  it('reads an ordinary file name as a file', () => {
    expect(libraryMediaKey('5b1f2c9e-1d2a-4f6b-9c3e-0a7d8e6f4b21.jpg')).toBeNull();
  });

  it('only counts the prefix at the very start', () => {
    expect(libraryMediaKey('photo-library:1.jpg')).toBeNull();
  });
});
