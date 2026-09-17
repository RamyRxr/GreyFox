import { and, isNull } from 'drizzle-orm';

import type { CardioSession, CardioStatus } from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { cardioSessions, cardioTypes } from '../schema';

/**
 * Cardio types and the sessions logged against them.
 *
 * GPS is not here. `cardio_track_points` exists in the schema and nothing
 * writes to it yet — a recorded route is its own feature, and it needs a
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
 * Saves a finished recording.
 *
 * Takes a whole session because that is what the recording screen has: it has
 * been holding the elapsed time, distance and targets in memory for the length
 * of the run, and the row is the first time any of it is written down.
 */
export function saveCardioSession(session: CardioSession): void {
  db.insert(cardioSessions).values(session).run();
}
