import { and, eq, isNull } from 'drizzle-orm';

import { nameToStore } from '@/i18n/built-in';
import { parseMuscles } from '@/lib/muscles';
import type { Exercise, MeasurementKind } from '@/types';
import { db } from '../../client';
import { newEntity, stamp } from '../../entity';
import {
  exerciseLinks, exercises, measurementOptions, muscleGroups, workoutTemplateExercises,
} from '../../schema';

/* ------------------------------------------------------- groups and kinds */

export function muscleGroupsQuery() {
  return db
    .select()
    .from(muscleGroups)
    .where(isNull(muscleGroups.deletedAt))
    .orderBy(muscleGroups.sortOrder);
}

export function measurementOptionsQuery() {
  return db
    .select()
    .from(measurementOptions)
    .where(isNull(measurementOptions.deletedAt))
    .orderBy(measurementOptions.createdAt);
}

export function addMuscleGroup(name: string): string {
  const now = stamp();
  const entity = newEntity(now);
  const existing = muscleGroupsQuery().all();
  const sortOrder = existing.length > 0 ? existing[existing.length - 1].sortOrder + 1 : 0;
  db.insert(muscleGroups).values({ ...entity, name, sortOrder }).run();
  return entity.id;
}

/**
 * Renames a muscle group.
 *
 * Nothing references a group by its name — exercises hold `muscle_group_id` —
 * so this is a label change and every exercise filed under it stays filed.
 * A blank name is ignored rather than written: a group with no name is
 * unreachable in every picker that lists it. A name sent back exactly as the
 * screen translated it keeps the built-in one underneath — see `nameToStore`.
 */
export function renameMuscleGroup(id: string, name: string): void {
  const trimmed = name.trim();
  if (trimmed.length === 0) return;
  const stored = db
    .select({ name: muscleGroups.name })
    .from(muscleGroups)
    .where(eq(muscleGroups.id, id))
    .get()?.name;
  db.update(muscleGroups)
    .set({ name: stored === undefined ? trimmed : nameToStore('muscleGroup', stored, trimmed), updatedAt: stamp() })
    .where(eq(muscleGroups.id, id))
    .run();
}

/**
 * Moves a group one place.
 *
 * The seven seeded groups are anatomy and do not change, but their *order* is a
 * preference — which is exactly why they live in a table with a `sort_order`
 * rather than in a hardcoded array that could not hold one.
 */
export function moveMuscleGroup(id: string, direction: -1 | 1): void {
  const ordered = muscleGroupsQuery().all();
  const index = ordered.findIndex((group) => group.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= ordered.length) return;

  const now = stamp();
  db.transaction((tx) => {
    tx.update(muscleGroups)
      .set({ sortOrder: ordered[target].sortOrder, updatedAt: now })
      .where(eq(muscleGroups.id, ordered[index].id))
      .run();
    tx.update(muscleGroups)
      .set({ sortOrder: ordered[index].sortOrder, updatedAt: now })
      .where(eq(muscleGroups.id, ordered[target].id))
      .run();
  });
}

/**
 * Removes a muscle group, and the exercises filed under it.
 *
 * **The group goes, the history stays.** "Delete" here is the app's usual
 * two-level removal, not a purge: the group is soft-deleted and each of its
 * exercises is *archived*, which is exactly what `archiveExercise` does one at
 * a time. So the group and its exercises leave every list, every picker and
 * every template — and the sets you logged against them survive, because a
 * `workout_sets` row belongs to the session that happened, not to whether you
 * still keep that exercise in your library.
 *
 * That distinction is the whole of trap 4 in `docs/principles.md`. Removing a group you
 * have trained against for six months should not silently make six months of
 * volume disappear out of the charts, and nothing in the confirmation a user
 * sees could reasonably warn them that it would.
 *
 * One transaction, because a half-done delete leaves exercises pointing at a
 * group that is gone — which every screen reads as an exercise with no group
 * at all.
 */
export function deleteMuscleGroup(id: string): void {
  const now = stamp();

  const members = db
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(eq(exercises.muscleGroupId, id), isNull(exercises.archivedAt)))
    .all()
    .map((row) => row.id);

  db.transaction((tx) => {
    tx.update(muscleGroups)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(muscleGroups.id, id))
      .run();

    for (const exerciseId of members) {
      tx.update(exercises)
        .set({ archivedAt: now, updatedAt: now })
        .where(eq(exercises.id, exerciseId))
        .run();
      // Out of every template too, the same way archiving one at a time does.
      tx.update(workoutTemplateExercises)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(
          eq(workoutTemplateExercises.exerciseId, exerciseId),
          isNull(workoutTemplateExercises.deletedAt),
        ))
        .run();
    }
  });
}

export function addMeasurementOption(input: {
  name: string; hint: string; basis: MeasurementKind;
}): string {
  const now = stamp();
  const entity = newEntity(now);
  db.insert(measurementOptions)
    .values({ ...entity, name: input.name, hint: input.hint, basis: input.basis, builtIn: false })
    .run();
  return entity.id;
}

/* -------------------------------------------------------------- exercises */

export function exercisesQuery() {
  return db
    .select()
    .from(exercises)
    .where(isNull(exercises.deletedAt))
    .orderBy(exercises.createdAt);
}

export function exerciseLinksQuery() {
  return db
    .select({ exerciseId: exerciseLinks.exerciseId, url: exerciseLinks.url })
    .from(exerciseLinks)
    .where(isNull(exerciseLinks.deletedAt))
    .orderBy(exerciseLinks.sortOrder);
}

type ExerciseRow = Awaited<ReturnType<typeof exercisesQuery>>[number];

export function assembleExercises(
  rows: ExerciseRow[],
  links: { exerciseId: string; url: string }[],
): Exercise[] {
  const byExercise = new Map<string, string[]>();
  for (const link of links) {
    const list = byExercise.get(link.exerciseId) ?? [];
    list.push(link.url);
    byExercise.set(link.exerciseId, list);
  }
  return rows.map((row) => ({
    ...row,
    links: byExercise.get(row.id) ?? [],
    primaryMuscles: parseMuscles(row.primaryMuscles),
    secondaryMuscles: parseMuscles(row.secondaryMuscles),
  }));
}

function writeLinks(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  exerciseId: string,
  links: string[],
  now: string,
): void {
  tx.update(exerciseLinks)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(exerciseLinks.exerciseId, exerciseId), isNull(exerciseLinks.deletedAt)))
    .run();

  // Blank entries are dropped here rather than in the form, so no caller can
  // write an empty link into the list.
  const rows = links
    .map((url) => url.trim())
    .filter((url) => url.length > 0)
    .map((url, index) => ({ ...newEntity(now), exerciseId, url, sortOrder: index }));
  if (rows.length > 0) tx.insert(exerciseLinks).values(rows).run();
}

export function addExercise(input: {
  name: string; muscleGroupId: string; equipment: string;
  description: string; links: string[]; measurementKind: string;
}): string {
  const now = stamp();
  const entity = newEntity(now);
  db.transaction((tx) => {
    tx.insert(exercises)
      .values({
        ...entity,
        name: input.name,
        muscleGroupId: input.muscleGroupId,
        description: input.description || null,
        equipment: input.equipment || null,
        measurementKind: input.measurementKind,
        archivedAt: null,
      })
      .run();
    writeLinks(tx, entity.id, input.links, now);
  });
  return entity.id;
}

export function updateExercise(id: string, patch: {
  name: string; muscleGroupId: string; equipment: string;
  description: string; links: string[]; measurementKind: string;
}): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(exercises)
      .set({
        name: patch.name,
        muscleGroupId: patch.muscleGroupId,
        equipment: patch.equipment || null,
        description: patch.description || null,
        measurementKind: patch.measurementKind,
        updatedAt: now,
      })
      .where(eq(exercises.id, id))
      .run();
    writeLinks(tx, id, patch.links, now);
  });
}

/**
 * Archive, never delete — an exercise with months of sets behind it would take
 * that history with it.
 *
 * Archiving also strips it out of every template that held it, because a
 * template is a plan for a session and a plan containing something you have
 * retired is not one.
 */
export function archiveExercise(id: string): string[] {
  const now = stamp();
  const affected = db
    .select({ templateId: workoutTemplateExercises.templateId })
    .from(workoutTemplateExercises)
    .where(and(
      eq(workoutTemplateExercises.exerciseId, id),
      isNull(workoutTemplateExercises.deletedAt),
    ))
    .all()
    .map((row) => row.templateId);

  db.transaction((tx) => {
    tx.update(exercises)
      .set({ archivedAt: now, updatedAt: now })
      .where(eq(exercises.id, id))
      .run();
    tx.update(workoutTemplateExercises)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(
        eq(workoutTemplateExercises.exerciseId, id),
        isNull(workoutTemplateExercises.deletedAt),
      ))
      .run();
  });

  // Handed back so the undo can put it in exactly the templates it was in.
  // Adding it to every template would be a worse outcome than the delete was.
  return affected;
}

export function restoreExercise(id: string, templateIds: string[]): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(exercises)
      .set({ archivedAt: null, updatedAt: now })
      .where(eq(exercises.id, id))
      .run();
    for (const templateId of templateIds) {
      tx.insert(workoutTemplateExercises)
        .values({ ...newEntity(now), templateId, exerciseId: id, sortOrder: 0 })
        .run();
    }
  });
}
