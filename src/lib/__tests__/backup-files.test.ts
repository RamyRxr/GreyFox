import {
  chunkLengths, fileUriFromPath, isSafeMediaName, restoreRecovery,
} from '../backup-files';

describe('chunkLengths', () => {
  test('a file smaller than a chunk is one part', () => {
    expect(chunkLengths(700, 1000)).toEqual([700]);
  });

  test('full chunks, then whatever is left', () => {
    expect(chunkLengths(2500, 1000)).toEqual([1000, 1000, 500]);
  });

  test('an exact multiple ends on a full chunk, with no empty part after it', () => {
    expect(chunkLengths(2000, 1000)).toEqual([1000, 1000]);
  });

  test('an empty file is still one part, so it is restored rather than dropped', () => {
    expect(chunkLengths(0, 1000)).toEqual([0]);
  });

  test('the parts always add back up to the file', () => {
    for (const size of [1, 999, 1000, 1001, 123_456]) {
      expect(chunkLengths(size, 1000).reduce((sum, length) => sum + length, 0)).toBe(size);
    }
  });
});

describe('isSafeMediaName', () => {
  test('accepts the names the app writes: an id and an extension', () => {
    expect(isSafeMediaName('3f9c2a1e-8b7d-4c6e-9f0a-1b2c3d4e5f60.jpg')).toBe(true);
    expect(isSafeMediaName('3f9c2a1e-8b7d-4c6e-9f0a-1b2c3d4e5f60.MP4')).toBe(true);
  });

  test('refuses anything that could leave the media folder', () => {
    expect(isSafeMediaName('../SQLite/greyfox.db')).toBe(false);
    expect(isSafeMediaName('..')).toBe(false);
    expect(isSafeMediaName('a/b.jpg')).toBe(false);
    expect(isSafeMediaName('a\\b.jpg')).toBe(false);
    expect(isSafeMediaName('.hidden')).toBe(false);
    expect(isSafeMediaName('')).toBe(false);
  });
});

describe('restoreRecovery', () => {
  test('an ordinary launch only tidies', () => {
    expect(restoreRecovery(false, true)).toBe('tidy');
    expect(restoreRecovery(false, false)).toBe('tidy');
  });

  test('stopped between the moves, with no database in place: the old one goes back', () => {
    expect(restoreRecovery(true, false)).toBe('putBack');
  });

  test('the restored database is in: the restore is finished, not undone', () => {
    expect(restoreRecovery(true, true)).toBe('finish');
  });
});

describe('fileUriFromPath', () => {
  test('turns the path SQLite reports into a URI the file system takes', () => {
    expect(fileUriFromPath('/data/user/0/com.ramyrxr.greyfox/files/SQLite'))
      .toBe('file:///data/user/0/com.ramyrxr.greyfox/files/SQLite');
  });

  test('leaves a URI as it is', () => {
    expect(fileUriFromPath('file:///data/files/SQLite')).toBe('file:///data/files/SQLite');
  });

  test('escapes what a URI cannot hold bare', () => {
    expect(fileUriFromPath('/var/My Documents/SQLite')).toBe('file:///var/My%20Documents/SQLite');
  });
});
