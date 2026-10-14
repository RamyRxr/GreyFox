import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import { DATABASE_NAME, finishPendingErase, recoverInterruptedRestore } from './database-file';
import * as schema from './schema';

/**
 * The database file, and the typed handle onto it.
 *
 * One SQLite file in the app's document directory. No server, no port, no
 * process — opening it is opening a file, and backing it up is copying one.
 *
 * **`enableChangeListener` is not optional.** It is what makes SQLite report
 * writes back to JavaScript, and `useLiveQuery` is built on those reports.
 * Without it every query still returns correct data and simply never updates
 * again: add a category in Settings and Today keeps showing the old list until
 * the screen remounts. Nothing errors, which is what makes it worth saying out
 * loud here rather than discovering later.
 *
 * Opened synchronously at module scope on purpose. The alternative is a
 * promise every caller has to await, which would put a loading state into
 * hooks that genuinely have nothing to wait for — the file is local and the
 * open is microseconds.
 */
/*
  Before the open, not after: a restore the app was killed in the middle of
  can leave the database set aside rather than in place, and opening first
  would create an empty one on top of it. See `database-file.ts`.

  A "Delete all data" left unfinished goes first: it deletes whatever a
  restore set aside too, so there is then nothing left to recover.
*/
finishPendingErase();
recoverInterruptedRestore();

export const sqlite = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });

/**
 * Handing `schema` to `drizzle()` is what gives queries their types and makes
 * the relational query API available. Without it every result is a bare row.
 */
export const db = drizzle(sqlite, { schema });

export { schema };
