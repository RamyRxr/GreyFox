import { exportFileName, isExportFileName, sqliteFiles } from '../erase';

/**
 * "Delete all data" deleting most of the data is a failure nobody would see:
 * the app comes back empty either way. These pin down what "all" means.
 */
describe('sqliteFiles', () => {
  it('includes the write-ahead log and shared memory, where the latest writes wait', () => {
    expect(sqliteFiles('greyfox.db')).toEqual(
      expect.arrayContaining(['greyfox.db', 'greyfox.db-wal', 'greyfox.db-shm', 'greyfox.db-journal']),
    );
  });
});

describe('export file names', () => {
  it('recognises the name the export writes', () => {
    expect(isExportFileName(exportFileName('2026-10-14'))).toBe(true);
  });

  it('leaves every other file in the cache alone', () => {
    expect(isExportFileName('greyfox-export.db')).toBe(false);
    expect(isExportFileName('greyfox-2026-10-14.db-wal')).toBe(false);
    expect(isExportFileName('photo-2026-10-14.jpg')).toBe(false);
    expect(isExportFileName('my-greyfox-2026-10-14.db')).toBe(false);
  });
});
