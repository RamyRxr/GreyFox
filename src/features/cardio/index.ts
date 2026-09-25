import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/cardio';
import type { SeriesPoint } from '@/lib';
import type { CardioKind, CardioSession, CardioType, DateKey } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

export function useCardioTypes(): CardioType[] {
  return useRows(repo.liveTypesQuery());
}

/** Every type including archived — a past session still names the one it used. */
export function useCardioType(id: string | undefined): CardioType | undefined {
  const types = useRows(repo.allTypesQuery());
  return useMemo(() => types.find((type) => type.id === id), [types, id]);
}

/**
 * Every activity by id, archived ones included — a session recorded against
 * an activity since archived still needs its name and its icon.
 */
export function useCardioTypesById(): ReadonlyMap<string, CardioType> {
  const types = useRows(repo.allTypesQuery());
  return useMemo(() => new Map(types.map((type) => [type.id, type])), [types]);
}

export function useCardioSessions(typeId?: string): CardioSession[] {
  const rows = useRows(repo.sessionsQuery());
  return useMemo(() => {
    const sessions = repo.assembleSessions(rows);
    return typeId ? sessions.filter((session) => session.cardioTypeId === typeId) : sessions;
  }, [rows, typeId]);
}

/** The sessions recorded on one day. What Today needs to stop guessing. */
export function useCardioOn(date: DateKey): CardioSession[] {
  const sessions = useCardioSessions();
  return useMemo(
    () => sessions.filter((session) => session.sessionDate === date),
    [sessions, date],
  );
}

export function useAddCardioType() {
  return guard(repo.addCardioType);
}

export function useUpdateCardioType() {
  return guard(repo.updateCardioType);
}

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

/**
 * Suggested activities offered when creating a type, each with the kind it
 * follows — picking "Ride Bike" should not leave it priced as a walk.
 *
 * Suggestions, not data — nothing is seeded from this and picking one just
 * fills the form. It outlived `src/mocks/`, which is why it lives here: it was
 * the only thing in that file that was never fake.
 */
const CARDIO_PRESETS: readonly { name: string; kind: CardioKind }[] = [
  { name: 'Ride Bike', kind: 'cycling' },
  { name: 'Sand Beach Running', kind: 'trail' },
  { name: 'Walking', kind: 'walking' },
  { name: 'Hiking', kind: 'trail' },
  { name: 'Swimming', kind: 'walking' },
  { name: 'Jump Rope', kind: 'walking' },
];

export function useCardioPresets(): readonly { name: string; kind: CardioKind }[] {
  return CARDIO_PRESETS;
}

/*
  The recorder: the session in progress, the location stream, and the writes.
  Split into its own file because it is the one part of cardio that cannot
  run in Node — everything it computes comes from `lib/`, which is pure and
  tested.
*/
export {
  discardRecording, finishRecording, pauseRecording, resumeRecording, startRecording,
  type StartInput,
} from './recorder';
export { useActiveRecording, useLiveFigures, useNow, type LiveFigures } from './live';
export { useSessionSeries, type SessionSeries } from './series';
