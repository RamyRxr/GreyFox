import { and, desc, eq, inArray, isNull } from 'drizzle-orm';

import { nameToStore } from '@/i18n/built-in';
import type { CardioKind, CardioSession, CardioStatus, DateKey, Timestamp } from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { cardioSessions, cardioTrackPoints, cardioTypes } from '../schema';

/**
 * Cardio types, the sessions logged against them, and their routes.
 *
 * A route is one row per accepted fix, which is the shape the schema was
 * designed for: rows can be appended while a run is still going, and an
 * encoded polyline could not without rewriting the whole string every fix.
 *
 * ## A session's life
 *
 * `startRecording` writes the row as `'recording'` → `appendTrackPoints` adds
 * the route in batches → `checkpointRecording` keeps the totals and the
 * `'recording'` / `'paused'` status current → `finishRecording` completes it,
 * or `discardRecording` throws it away. `activeRecording` is how a relaunch
 * finds one left open. Only completed rows are history — see `sessionsQuery`.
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

/**
 * Every **finished** session, oldest first (`assembleSessions` reverses it).
 *
 * `status = 'completed'` is the filter that matters. Since a recording writes
 * its row the moment Start is pressed — so a run survives the app being killed
 * — the table also holds the one session still in progress. Every reader of
 * this query is a history: the Graphs periods, the day view, the streak,
 * Today's card, the Cardio tab. A half-run appearing in any of them, its
 * distance still climbing, is a total that changes on its own. Filtering here,
 * once, is what makes that impossible for every one of them at the same time,
 * including readers not written yet.
 */
export function sessionsQuery() {
  return db
    .select()
    .from(cardioSessions)
    .where(and(isNull(cardioSessions.deletedAt), eq(cardioSessions.status, 'completed')))
    .orderBy(cardioSessions.startedAt);
}

type SessionRow = Awaited<ReturnType<typeof sessionsQuery>>[number];

export function assembleSessions(rows: SessionRow[]): CardioSession[] {
  // Newest first. Done here rather than in SQL because the list is small and
  // `orderBy` descending would then disagree with every other repository's
  // ascending default for no benefit.
  return [...rows].reverse();
}

export function addCardioType(input: {
  name: string;
  description: string;
  kind: CardioKind;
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
      kind: input.kind,
      // Only the seeded four are `is_default`; it marks "shipped with the app",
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
 * Renames an activity, rewrites its description, or changes its kind.
 *
 * The kind is editable because `0010` had to guess it for every activity
 * that existed before it, from the name alone — "Swimming" became walking,
 * the lowest estimate, and this is where that gets corrected. Changing it
 * re-prices sessions recorded from then on; a finished session's stored
 * calories are what they were when it was saved.
 *
 * A name or description sent back exactly as the screen translated it keeps
 * the built-in one underneath — see `nameToStore`.
 */
export function updateCardioType(
  id: string,
  patch: {
    name: string;
    description: string;
    kind: CardioKind;
    weeklyDistanceGoalM: number | null;
    weeklySessionGoal: number | null;
  },
): void {
  const stored = db
    .select({ name: cardioTypes.name, description: cardioTypes.description })
    .from(cardioTypes)
    .where(eq(cardioTypes.id, id))
    .get();
  const description = stored?.description
    ? nameToStore('cardioDescription', stored.description, patch.description)
    : patch.description;
  db.update(cardioTypes)
    .set({
      name: stored ? nameToStore('cardioType', stored.name, patch.name) : patch.name,
      description: description || null,
      kind: patch.kind,
      weeklyDistanceGoalM: patch.weeklyDistanceGoalM,
      weeklySessionGoal: patch.weeklySessionGoal,
      updatedAt: stamp(),
    })
    .where(eq(cardioTypes.id, id))
    .run();
}

/* ------------------------------------------------- by hand, and corrected */

/** What a session written by hand, or a correction, sets. */
export interface SessionFigures {
  cardioTypeId: string;
  sessionDate: DateKey;
  startedAt: Timestamp;
  durationSeconds: number;
  distanceM: number;
  calories: number;
}

/**
 * A session nobody recorded — a treadmill, a ride the phone was not on.
 *
 * Written finished, with no route: every screen already reads a session with
 * no points as "no route recorded", and its figures come from the row alone.
 * It ends when its moving time says it does, since there were no pauses to
 * know about.
 */
export function addManualSession(figures: SessionFigures, title: string): string {
  const entity = newEntity();
  db.insert(cardioSessions)
    .values({
      ...entity,
      ...figures,
      status: 'completed',
      endedAt: new Date(new Date(figures.startedAt).getTime() + figures.durationSeconds * 1000).toISOString(),
      title,
    })
    .run();
  return entity.id;
}

/**
 * Corrects a finished session's activity, day, start, time, distance and
 * calories. The route is left as recorded: a GPS glitch is corrected in the
 * totals every list, record and graph reads, not by redrawing the map.
 *
 * The end moves with the start, keeping however long the session lasted
 * with its pauses.
 */
export function correctSession(sessionId: string, figures: SessionFigures): void {
  const row = db
    .select({ startedAt: cardioSessions.startedAt, endedAt: cardioSessions.endedAt })
    .from(cardioSessions)
    .where(eq(cardioSessions.id, sessionId))
    .get();
  if (!row) return;
  const start = new Date(figures.startedAt).getTime();
  const lasted = row.endedAt === null
    ? figures.durationSeconds * 1000
    : new Date(row.endedAt).getTime() - new Date(row.startedAt).getTime();
  db.update(cardioSessions)
    .set({ ...figures, endedAt: new Date(start + lasted).toISOString(), updatedAt: stamp() })
    .where(eq(cardioSessions.id, sessionId))
    .run();
}

/**
 * Deletes a finished session and its route, together and soft — the same
 * shape as `discardRecording`, for a session that had already been saved.
 */
export function deleteFinishedSession(sessionId: string): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(cardioSessions)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(cardioSessions.id, sessionId))
      .run();
    tx.update(cardioTrackPoints)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(cardioTrackPoints.sessionId, sessionId), isNull(cardioTrackPoints.deletedAt)))
      .run();
  });
}

/* ------------------------------------------------------------- recording */

/**
 * One accepted GPS fix, as the recorder hands it over.
 *
 * Narrower than the table: `id` and the timestamps are this module's to mint,
 * and a caller that had to invent them could get two points sharing an id and
 * silently lose half a route.
 */
export interface RecordedPoint {
  latitude: number;
  longitude: number;
  accuracyM: number | null;
  altitudeM: number | null;
  speedMps: number | null;
  /** Milliseconds since the epoch, as `expo-location` reports it. */
  timestamp: number;
  /** Moving time at this fix, pauses excluded. See the column in the schema. */
  movingSeconds: number;
  /** 0, then +1 after every resume. */
  segment: number;
}

/** What Start knows: the activity, the day, and the target if there is one. */
export interface NewRecording {
  cardioTypeId: string;
  sessionDate: DateKey;
  startedAt: Timestamp;
  title: string | null;
  targetDistanceM: number | null;
  targetDurationSeconds: number | null;
  targetCalories: number | null;
}

/**
 * Writes the session row the moment Start is pressed, as `'recording'`.
 *
 * **The row exists before the run does, on purpose.** A recording that lives
 * only in memory is lost the moment Android reclaims the app — which it does
 * to a backgrounded app with the screen off, which is exactly where a run is
 * spent. With the row written first and points appended as they arrive, a
 * killed app loses the last few seconds rather than the whole run, and the
 * next launch finds it and puts it back (see `activeRecording`).
 *
 * `status` is what the column was always for; this is the first code to use
 * the two values other than `'completed'`. Distance, time and calories start
 * at zero and are brought up to date by `checkpointRecording`.
 */
export function startRecording(input: NewRecording): string {
  const now = stamp();
  const entity = newEntity(now);

  db.insert(cardioSessions)
    .values({
      ...entity,
      ...input,
      status: 'recording',
      endedAt: null,
      durationSeconds: 0,
      distanceM: 0,
      calories: null,
      notes: null,
      targetPaceSPerKm: null,
    })
    .run();

  return entity.id;
}

/**
 * Appends fixes to a recording's route, in one statement.
 *
 * One statement rather than a loop: a batch is a handful of rows, but a loop
 * is a round trip each through the bridge, on a path that runs every few
 * seconds for the length of a run.
 */
export function appendTrackPoints(sessionId: string, points: readonly RecordedPoint[]): void {
  if (points.length === 0) return;
  const now = stamp();

  db.insert(cardioTrackPoints)
    .values(points.map((point) => ({
      ...newEntity(now),
      sessionId,
      recordedAt: new Date(point.timestamp).toISOString(),
      latitude: point.latitude,
      longitude: point.longitude,
      altitudeM: point.altitudeM,
      accuracyM: point.accuracyM,
      speedMps: point.speedMps,
      movingSeconds: point.movingSeconds,
      segment: point.segment,
    })))
    .run();
}

export interface RecordingProgress {
  status: Extract<CardioStatus, 'recording' | 'paused'>;
  durationSeconds: number;
  distanceM: number;
}

/**
 * Brings the in-progress row up to date: status, moving time and distance.
 *
 * Called on pause, on resume, and every so often while running — not on every
 * fix. Each write to `cardio_sessions` re-runs every live query on it, and
 * all five tabs are mounted at once.
 */
export function checkpointRecording(sessionId: string, progress: RecordingProgress): void {
  db.update(cardioSessions)
    .set({
      status: progress.status,
      durationSeconds: Math.round(progress.durationSeconds),
      distanceM: progress.distanceM,
      updatedAt: stamp(),
    })
    .where(eq(cardioSessions.id, sessionId))
    .run();
}

export interface FinishedRecording {
  endedAt: Timestamp;
  /** Whole seconds — the column is an integer, and the charts are rebuilt from it. */
  durationSeconds: number;
  distanceM: number;
  calories: number;
}

/**
 * Closes a recording: the last points and the final figures, **both or
 * neither**.
 *
 * Most of the route is already on disk by now — it was appended as it came
 * in. What is left is the tail since the last flush and the row itself, and
 * one transaction means a failure halfway leaves a recording that can still
 * be finished rather than a completed run missing its last minute.
 */
export function finishRecording(
  sessionId: string,
  result: FinishedRecording,
  tail: readonly RecordedPoint[] = [],
): void {
  db.transaction(() => {
    appendTrackPoints(sessionId, tail);
    db.update(cardioSessions)
      .set({ ...result, status: 'completed', updatedAt: stamp() })
      .where(eq(cardioSessions.id, sessionId))
      .run();
  });
}

/**
 * Throws a recording away: the row and every point, together.
 *
 * Soft, like every delete in this schema — `deleted_at` rather than `DELETE`,
 * so the day a second device is reconciled it learns the run was discarded
 * rather than never hearing of it.
 */
export function discardRecording(sessionId: string): void {
  const now = stamp();
  db.transaction(() => {
    db.update(cardioTrackPoints)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(cardioTrackPoints.sessionId, sessionId))
      .run();
    db.update(cardioSessions)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(cardioSessions.id, sessionId))
      .run();
  });
}

/**
 * The recording left in progress, if there is one — read once, at launch.
 *
 * Newest first, and only one: the recorder refuses to start a second session
 * while one is open, so more than one here would mean a bug, and the newest
 * is the one the user was last doing.
 */
export function activeRecording(): CardioSession | null {
  const rows = db
    .select()
    .from(cardioSessions)
    .where(and(
      isNull(cardioSessions.deletedAt),
      inArray(cardioSessions.status, ['recording', 'paused']),
    ))
    .orderBy(desc(cardioSessions.startedAt))
    .limit(1)
    .all();
  return rows.length > 0 ? rows[0] : null;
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
      altitudeM: cardioTrackPoints.altitudeM,
      speedMps: cardioTrackPoints.speedMps,
      recordedAt: cardioTrackPoints.recordedAt,
      movingSeconds: cardioTrackPoints.movingSeconds,
      segment: cardioTrackPoints.segment,
    })
    .from(cardioTrackPoints)
    .where(and(
      eq(cardioTrackPoints.sessionId, sessionId),
      isNull(cardioTrackPoints.deletedAt),
    ))
    .orderBy(cardioTrackPoints.recordedAt);
}
