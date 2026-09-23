import { and, eq, isNull } from 'drizzle-orm';

import type { CardioSession, CardioStatus, Entity } from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { cardioSessions, cardioTrackPoints, cardioTypes } from '../schema';

/**
 * Cardio types, the sessions logged against them, and their routes.
 *
 * `cardio_track_points` is written now. The note that used to sit here said
 * nothing wrote to it yet — that was true while recording was simulated. A
 * route is one row per accepted fix, which is the shape the schema was
 * designed for and the reason no migration was needed to start using it.
 *
 * (Historic note, kept because it explains the shape: a recorded route needs a
 * development build rather than a repository function.
 */

export function liveTypesQuery() {
  return db
    .select()
    .from(cardioTypes)
    .where(and(isNull(cardioTypes.deletedAt), isNull(cardioTypes.archivedAt)))
    .orderBy(cardioTypes.sortOrder);
}

export function allTypesQuery() {
  return db
    .select()
    .from(cardioTypes)
    .where(isNull(cardioTypes.deletedAt))
    .orderBy(cardioTypes.sortOrder);
}

/** Newest first — a session list is read from the most recent backwards. */
export function sessionsQuery() {
  return db
    .select()
    .from(cardioSessions)
    .where(isNull(cardioSessions.deletedAt))
    .orderBy(cardioSessions.startedAt);
}

type SessionRow = Awaited<ReturnType<typeof sessionsQuery>>[number];

export function assembleSessions(rows: SessionRow[]): CardioSession[] {
  // Newest first. Done here rather than in SQL because the list is small and
  // `orderBy` descending would then disagree with every other repository's
  // ascending default for no benefit.
  return [...rows]
    .reverse()
    .map((row) => ({ ...row, status: row.status as CardioStatus }));
}

export function addCardioType(input: {
  name: string;
  description: string;
  weeklyDistanceGoalM: number | null;
  weeklySessionGoal: number | null;
}): string {
  const now = stamp();
  const entity = newEntity(now);
  const existing = allTypesQuery().all();
  const sortOrder = existing.length > 0 ? existing[existing.length - 1].sortOrder + 1 : 0;

  db.insert(cardioTypes)
    .values({
      ...entity,
      name: input.name,
      description: input.description || null,
      // Only the seeded two are `is_default`; it marks "shipped with the app",
      // not "preferred".
      isDefault: false,
      weeklyDistanceGoalM: input.weeklyDistanceGoalM,
      weeklySessionGoal: input.weeklySessionGoal,
      sortOrder,
      archivedAt: null,
    })
    .run();

  return entity.id;
}

/**
 * A finished recording, as the screen has it.
 *
 * Everything about the run and nothing about the row. The recording screen has
 * been holding the elapsed time, distance and targets in memory for the length
 * of the session, and this is the first moment any of it is written down — but
 * the `id` and the three timestamps are not its business, for the same reason
 * they are not `TrackFix`'s below.
 *
 * **It used to take the whole `CardioSession`, and the screen minted
 * `cs-${Date.now()}`.** That is the one non-UUID primary key in the database:
 * `entity.ts` exists precisely so no caller has to remember this, and it was
 * bypassed here. Nothing breaks today — the row saves, the app reads it back —
 * which is exactly the problem. It surfaces the day two devices are reconciled
 * and a key that was never universally unique has to behave as if it were.
 * Narrowing the parameter is what makes it impossible to get wrong again,
 * rather than a comment asking the next caller to be careful.
 */
export type NewCardioSession = Omit<CardioSession, keyof Entity>;

/**
 * One accepted GPS fix, as the recording screen hands it over.
 *
 * Narrower than the table: `id` and the timestamps are this function's to
 * mint, and a caller that had to invent them could get two points sharing an
 * id and silently lose half a route.
 */
export interface TrackFix {
  latitude: number;
  longitude: number;
  accuracyM: number | null;
  /** Milliseconds since the epoch, as `expo-location` reports it. */
  timestamp: number;
}

/**
 * Saves a finished session and, if there is one, the route it took.
 *
 * **Both or neither.** A session row without its points is a run whose
 * distance survived and whose shape did not; points without their session are
 * orphans nothing will ever read. One transaction means a failure halfway
 * leaves the database as it was rather than half a run.
 *
 * Points are inserted in one statement rather than in a loop. A 40-minute run
 * at a fix every two seconds is about 1,200 rows, and 1,200 round trips
 * through the bridge at the moment the user presses Finish is a visible
 * freeze on the one action that must feel instant.
 */
export function saveCardioSession(
  session: NewCardioSession,
  track: TrackFix[] = [],
): string {
  const now = stamp();
  const entity = newEntity(now);

  db.transaction((tx) => {
    tx.insert(cardioSessions).values({ ...entity, ...session }).run();

    if (track.length === 0) return;

    tx.insert(cardioTrackPoints).values(
      track.map((fix) => ({
        ...newEntity(now),
        sessionId: entity.id,
        recordedAt: new Date(fix.timestamp).toISOString(),
        latitude: fix.latitude,
        longitude: fix.longitude,
        altitudeM: null,
        accuracyM: fix.accuracyM,
        speedMps: null,
      })),
    ).run();
  });

  return entity.id;
}

/**
 * The route of one session, oldest fix first.
 *
 * Ordered by `recorded_at` rather than by insertion, because the order is
 * what makes it a line. Rows arriving out of order would draw a scribble, and
 * a scribble is not obviously wrong on a map of a real route.
 */
export function trackPointsQuery(sessionId: string) {
  return db
    .select({
      latitude: cardioTrackPoints.latitude,
      longitude: cardioTrackPoints.longitude,
      accuracyM: cardioTrackPoints.accuracyM,
      recordedAt: cardioTrackPoints.recordedAt,
    })
    .from(cardioTrackPoints)
    .where(and(
      eq(cardioTrackPoints.sessionId, sessionId),
      isNull(cardioTrackPoints.deletedAt),
    ))
    .orderBy(cardioTrackPoints.recordedAt);
}
