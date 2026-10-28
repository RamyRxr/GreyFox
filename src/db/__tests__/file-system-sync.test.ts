import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * File reads and writes that must finish before the next line runs.
 *
 * Since Expo SDK 58, `FileHandle.readBytes` and `writeBytes` return Promises;
 * `readBytesSync` and `writeBytesSync` are what they used to be. The backup
 * code reads and writes a file in chunks and closes the handle straight after
 * — so the async versions there pack a Promise instead of a photo, or close a
 * clip before it is written. Neither throws, and the type checker cannot see
 * an ignored Promise. This can.
 */

const SRC = join(__dirname, '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('file handles', () => {
  it('are read and written with the synchronous calls', () => {
    const offenders = sourceFiles(SRC).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((line, index) => ({ line: line.trim(), at: `${path.slice(SRC.length + 1)}:${index + 1}` }))
        .filter(({ line }) => /\.(readBytes|writeBytes)\(/.test(line) && !line.startsWith('*'))
        .map(({ at }) => at));
    expect(offenders).toEqual([]);
  });
});
