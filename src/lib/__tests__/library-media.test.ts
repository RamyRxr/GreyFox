import { libraryMediaKey, libraryMediaName, splitMusclePictures } from '../library-media';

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

describe('splitMusclePictures', () => {
  const start = { id: 'a', uri: 'library:flat/bench-press-start' };
  const end = { id: 'b', uri: 'library:flat/bench-press-end' };
  const chest = { id: 'c', uri: 'library:muscles/pectoralis-major' };
  const triceps = { id: 'd', uri: 'library:muscles/triceps-brachii' };
  const ownPhoto = { id: 'e', uri: '0199-setup.jpg' };

  it('puts the movement first and the muscles after, each in its own order', () => {
    expect(splitMusclePictures([start, end, chest, triceps, ownPhoto])).toEqual({
      movement: [start, end, ownPhoto],
      muscles: [chest, triceps],
    });
  });

  it('never takes a photo someone added for a muscle picture', () => {
    // A file someone named after a muscle is still their file.
    const named = { id: 'f', uri: 'muscles-chest.jpg' };
    expect(splitMusclePictures([named]).muscles).toEqual([]);
  });

  it('gives two empty lists for no media', () => {
    expect(splitMusclePictures([])).toEqual({ movement: [], muscles: [] });
  });
});
