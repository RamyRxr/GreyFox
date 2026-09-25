import { and, isNotNull, isNull } from 'drizzle-orm';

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
      exerciseId: entry.exerciseId,
      name: exerciseNames.get(entry.exerciseId) ?? 'Exercise',
      note: entry.note ?? '',
      sets: setsByEntry.get(entry.id) ?? [],
    });
    entriesByWorkout.set(entry.workoutId, list);
  }

  // Newest first, which is how every history screen reads.
  return [...rows].reverse().map((row) => ({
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

      /*
        Numbered from the grouping, not from row position.

        A row is a *part* now, so `setIndex + 1` would have given a dropped
        set two set numbers and banked it as two sets — the exact thing the
        column was added to stop. Grouping first and numbering the groups
        also renumbers densely, so a blank set left in the middle of the
        draft does not leave a gap in what gets stored.
      */
      const setRows = groupSets(entry.sets).flatMap((group, setIndex) =>
        group.map((set, partIndex) => ({
          ...newEntity(now),
          workoutExerciseId: workoutExercise.id,
          setNumber: setIndex + 1,
          partNumber: partIndex + 1,
          reps: set.reps,
          weightKg: set.weightKg,
        })),
      );
      if (setRows.length > 0) tx.insert(workoutSets).values(setRows).run();
    });
  });
}
