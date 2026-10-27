import { isNull } from 'drizzle-orm';

import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { workoutDraft } from '../schema';

/**
 * Parking for the workout in progress.
 *
 * Read and written whole — see the note on `workout_draft` in the schema for
 * why this one is a blob when nothing else is.
 *
 * Failure here is deliberately quiet, and it is the only place in the app that
 * is true. Everything else reports, because a silent failure looks like
 * success. This does the opposite reasoning: the draft is a *safety net* under
 * state that already exists in memory and is still on screen. Interrupting
 * someone mid-set with an alert about a background save would cost more than
 * the thing it is warning about — the session is not lost, it is merely
 * unparked, and the next keystroke tries again.
 */

/**
 * The parked session, and when it was last parked.
 *
 * `updatedAt` is the latest moment the session is known to have been in use.
 * A draft parked before sessions carried their own day has nothing else to
 * date it by — see `recoveredWorkoutDate`.
 */
export function readDraft(): { state: string; updatedAt: string } | null {
  const rows = db
    .select({ state: workoutDraft.state, updatedAt: workoutDraft.updatedAt })
    .from(workoutDraft)
    .where(isNull(workoutDraft.deletedAt))
    .limit(1)
    .all();
  return rows.length > 0 ? rows[0] : null;
}

export function writeDraft(state: string): void {
  const now = stamp();
  try {
    const rows = db
      .select({ id: workoutDraft.id })
      .from(workoutDraft)
      .limit(1)
      .all();

    if (rows.length > 0) {
      db.update(workoutDraft).set({ state, deletedAt: null, updatedAt: now }).run();
      return;
    }
    db.insert(workoutDraft).values({ ...newEntity(now), state }).run();
  } catch {
    // See the note above: the session is still in memory and on screen.
  }
}

export function clearDraft(): void {
  try {
    db.delete(workoutDraft).run();
  } catch {
    // Same reasoning. A stale draft is recovered from on next launch, and a
    // finished session has already been written to `workouts` by this point.
  }
}
