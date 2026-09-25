import { useMemo } from 'react';

import { useRows } from '@/db/live';
import * as repo from '@/db/repositories/cardio';
import type { SeriesPoint } from '@/lib';

/*
  Its own module, not a function in `index.ts`: `series.ts` needs it, and
  `index.ts` re-exports `series.ts`, so importing it from the index made a
  require cycle — a module that can be read before it has finished loading.
  Nothing inside `features/cardio/` imports from its own index.
*/

/**
 * The route of a saved session, oldest fix first, with the moving time and
 * segment each fix was recorded in.
 *
 * `SeriesPoint` is a `Fix` with two more fields, so the map, `buildTimeline`
 * and `trackDistanceM` all take it as it is. Points saved before `0010` have
 * no moving time; the series falls back to their wall-clock offsets.
 */
export function useSessionTrack(sessionId: string | undefined): SeriesPoint[] {
  const rows = useRows(repo.trackPointsQuery(sessionId ?? ''), [sessionId]);
  return useMemo(
    () => rows.map((row) => ({
      latitude: row.latitude,
      longitude: row.longitude,
      accuracyM: row.accuracyM,
      timestamp: Date.parse(row.recordedAt),
      movingSeconds: row.movingSeconds,
      segment: row.segment,
    })),
    [rows],
  );
}
