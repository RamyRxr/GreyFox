import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';

import { groupSets } from '@/lib';
import type { SessionSet, WorkoutSession, WorkoutSet } from '@/types';
import { db } from '../../client';
import { newEntity, stamp } from '../../entity';
import { workoutExercises, workoutSets, workouts } from '../../schema';

/* ---------------------------------------------------------------- history */

export function workoutsQuery() {
  return db
    .select()
    .from(workouts)
    .where(and(isNull(workouts.deletedAt), isNotNull(workouts.finishedAt)))
    .orderBy(workouts.workoutDate);
}

export function workoutExercisesQuery() {
  return db
    .select({
      id: workoutExercises.id,
      workoutId: workoutExercises.workoutId,
      exerciseId: workoutExercises.exerciseId,
      note: workoutExercises.note,
    })
    .from(workoutExercises)
    .where(isNull(workoutExercises.deletedAt))
    .orderBy(workoutExercises.sortOrder);
}

export function workoutSetsQuery() {
  return db
    .select({
      workoutExerciseId: workoutSets.workoutExerciseId,
      setNumber: workoutSets.setNumber,
      reps: workoutSets.reps,
      weightKg: workoutSets.weightKg,
    })
    .from(workoutSets)
    .where(isNull(workoutSets.deletedAt))
    /*
      By part within the set, not by set alone. Ordering on `set_number` only
      left the parts of a dropped set in whatever order SQLite returned them,
      so `8 × 14` into `4 × 12` could come back the light half first and be
      drawn as a set that got *heavier* without racking.
    */
    .orderBy(workoutSets.setNumber, workoutSets.partNumber);
}

/**
 * Stitches finished sessions into what the history screens read.
 *
 * **`templateName` is resolved from `template_id`, not stored on the session.**
 * The in-memory version kept the name, so renaming a template orphaned every
 * session that used it and the "done 12 times" count restarted at one. The
 * feature module's own comment called that a real limitation and said fixing it
 * "belongs with persistence" — this is that.
 */
export function assembleSessions(
  rows: { id: string; workoutDate: string; templateId: string | null; minutes: number | null }[],
  entries: { id: string; workoutId: string; exerciseId: string; note: string | null }[],
  sets: { workoutExerciseId: string; setNumber: number; reps: number; weightKg: number }[],
  exerciseNames: Map<string, string>,
  templateNames: Map<string, string>,
): WorkoutSession[] {
  /*
    `setNumber` is carried through rather than dropped here. A session's rows
    are one per *part*, so without it a three-set workout with two drops in it
    is indistinguishable from a five-set workout — and every screen that says
    "5 sets" would say the wrong number. See `countSets`.
  */
  const setsByEntry = new Map<string, SessionSet[]>();
  for (const set of sets) {
    const list = setsByEntry.get(set.workoutExerciseId) ?? [];
    list.push({ setNumber: set.setNumber, reps: set.reps, weightKg: set.weightKg });
    setsByEntry.set(set.workoutExerciseId, list);
  }

  const entriesByWorkout = new Map<string, WorkoutSession['entries']>();
  for (const entry of entries) {
    const list = entriesByWorkout.get(entry.workoutId) ?? [];
    list.push({
      id: entry.id,
      exerciseId: entry.exerciseId,
      name: exerciseNames.get(entry.exerciseId) ?? 'Exercise',
      note: entry.note ?? '',
      sets: setsByEntry.get(entry.id) ?? [],
    });
    entriesByWorkout.set(entry.workoutId, list);
  }

  // Newest first, which is how every history screen reads.
  return [...rows].reverse().map((row) => ({
    id: row.id,
    date: row.workoutDate,
    templateName: row.templateId ? templateNames.get(row.templateId) ?? null : null,
    minutes: row.minutes ?? 0,
    entries: entriesByWorkout.get(row.id) ?? [],
  }));
}

/**
 * Banks a finished session.
 *
 * A session with nothing logged is not written at all — an empty row would
 * count towards "done 12 times" and towards the day's minutes without
 * representing anything that happened.
 */
export function finishWorkout(input: {
  date: string;
  templateId: string | null;
  minutes: number;
  entries: { exerciseId: string; note: string; sets: WorkoutSet[] }[];
}): void {
  const logged = input.entries.filter((entry) => entry.sets.length > 0);
  if (logged.length === 0) return;

  const now = stamp();
  const workout = newEntity(now);

  db.transaction((tx) => {
    tx.insert(workouts)
      .values({
        ...workout,
        workoutDate: input.date,
        templateId: input.templateId,
        notes: null,
        finishedAt: now,
        minutes: input.minutes,
      })
      .run();

    logged.forEach((entry, index) => {
      const workoutExercise = newEntity(now);
      tx.insert(workoutExercises)
        .values({
          ...workoutExercise,
          workoutId: workout.id,
          exerciseId: entry.exerciseId,
          sortOrder: index,
          note: entry.note || null,
        })
        .run();

      const setRows = setRowsFor(workoutExercise.id, entry.sets, now);
      if (setRows.length > 0) tx.insert(workoutSets).values(setRows).run();
    });
  });
}

/**
 * The `workout_sets` rows for one exercise's sets.
 *
 * Numbered from the grouping, not from row position. A row is a *part*, so
 * `setIndex + 1` would have given a dropped set two set numbers and banked it
 * as two sets — the exact thing the column was added to stop. Grouping first
 * and numbering the groups also renumbers densely, so a blank set left in the
 * middle of the draft does not leave a gap in what gets stored.
 */
function setRowsFor(workoutExerciseId: string, sets: readonly WorkoutSet[], now: string) {
  return groupSets([...sets]).flatMap((group, setIndex) =>
    group.map((set, partIndex) => ({
      ...newEntity(now),
      workoutExerciseId,
      setNumber: setIndex + 1,
      partNumber: partIndex + 1,
      reps: set.reps,
      weightKg: set.weightKg,
    })),
  );
}

/* ------------------------------------------------------------ correcting */

/**
 * Replaces one exercise's sets and note inside a finished session.
 *
 * The old set rows are soft-deleted and the new ones written, rather than
 * edited one by one: a correction can add, remove or regroup sets, and
 * matching old rows to new ones would be guesswork. Records, volume and
 * "best set" are all worked out from these rows on read, so they follow.
 *
 * No sets left means the exercise is taken out of the session, and a session
 * with no exercise left is deleted — an empty session would count towards
 * "done 12 times" without representing anything that happened, the same rule
 * `finishWorkout` applies.
 */
export function replaceSessionEntry(
  workoutExerciseId: string,
  sets: readonly WorkoutSet[],
  note: string,
): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(workoutSets)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(workoutSets.workoutExerciseId, workoutExerciseId), isNull(workoutSets.deletedAt)))
      .run();

    const entry = tx
      .select({ workoutId: workoutExercises.workoutId })
      .from(workoutExercises)
      .where(eq(workoutExercises.id, workoutExerciseId))
      .get();
    if (!entry) return;

    if (sets.length > 0) {
      tx.insert(workoutSets).values(setRowsFor(workoutExerciseId, sets, now)).run();
      tx.update(workoutExercises)
        .set({ note: note.trim() || null, updatedAt: now })
        .where(eq(workoutExercises.id, workoutExerciseId))
        .run();
    } else {
      tx.update(workoutExercises)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(workoutExercises.id, workoutExerciseId))
        .run();
      const left = tx
        .select({ id: workoutExercises.id })
        .from(workoutExercises)
        .where(and(eq(workoutExercises.workoutId, entry.workoutId), isNull(workoutExercises.deletedAt)))
        .all();
      if (left.length === 0) {
        tx.update(workouts)
          .set({ deletedAt: now, updatedAt: now })
          .where(eq(workouts.id, entry.workoutId))
          .run();
        return;
      }
    }

    tx.update(workouts).set({ updatedAt: now }).where(eq(workouts.id, entry.workoutId)).run();
  });
}

/**
 * Deletes a finished session, its exercises and their sets, under one stamp —
 * soft, like every delete here, so `restoreSession` can bring back exactly
 * those rows and nothing deleted earlier.
 */
export function deleteSession(workoutId: string): void {
  const now = stamp();
  db.transaction((tx) => {
    const entryIds = tx
      .select({ id: workoutExercises.id })
      .from(workoutExercises)
      .where(and(eq(workoutExercises.workoutId, workoutId), isNull(workoutExercises.deletedAt)))
      .all()
      .map((row) => row.id);
    if (entryIds.length > 0) {
      tx.update(workoutSets)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(inArray(workoutSets.workoutExerciseId, entryIds), isNull(workoutSets.deletedAt)))
        .run();
      tx.update(workoutExercises)
        .set({ deletedAt: now, updatedAt: now })
        .where(inArray(workoutExercises.id, entryIds))
        .run();
    }
    tx.update(workouts)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(workouts.id, workoutId))
      .run();
  });
}

/** Undo for `deleteSession`: the rows that went with it, by its stamp. */
export function restoreSession(workoutId: string): void {
  const row = db
    .select({ deletedAt: workouts.deletedAt })
    .from(workouts)
    .where(eq(workouts.id, workoutId))
    .get();
  if (!row || row.deletedAt === null) return;
  const deletedAt = row.deletedAt;
  const now = stamp();

  db.transaction((tx) => {
    const entryIds = tx
      .select({ id: workoutExercises.id })
      .from(workoutExercises)
      .where(and(eq(workoutExercises.workoutId, workoutId), eq(workoutExercises.deletedAt, deletedAt)))
      .all()
      .map((entry) => entry.id);
    if (entryIds.length > 0) {
      tx.update(workoutSets)
        .set({ deletedAt: null, updatedAt: now })
        .where(and(inArray(workoutSets.workoutExerciseId, entryIds), eq(workoutSets.deletedAt, deletedAt)))
        .run();
      tx.update(workoutExercises)
        .set({ deletedAt: null, updatedAt: now })
        .where(inArray(workoutExercises.id, entryIds))
        .run();
    }
    tx.update(workouts)
      .set({ deletedAt: null, updatedAt: now })
      .where(eq(workouts.id, workoutId))
      .run();
  });
}
