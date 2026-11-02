import { useMemo } from 'react';

import { guard } from '@/db/write';
import * as repo from '@/db/repositories/gym';

/**
 * Correcting a finished session: one exercise's sets, or the whole session.
 *
 * A session used to be a record nobody could touch — a weight typed wrong
 * stayed in the records forever, and a session logged twice counted twice.
 * Every figure built from sessions (records, volume, the graphs) is worked out
 * on read, so a correction here reaches all of them without anything else
 * having to know.
 */
export function useSessionEdits() {
  return useMemo(
    () => ({
      replaceSessionEntry: guard(repo.replaceSessionEntry),
      deleteSession: guard(repo.deleteSession),
      restoreSession: guard(repo.restoreSession),
    }),
    [],
  );
}
