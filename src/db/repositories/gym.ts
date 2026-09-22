import { and, eq, isNull, isNotNull } from 'drizzle-orm';
import { Directory, File, Paths } from 'expo-file-system';

import { groupSets } from '@/lib';
import type {
  DraftMedia, Exercise, MeasurementKind, SessionSet,
  WorkoutSession, WorkoutSet, WorkoutTemplate,
} from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import {
  exerciseLinks, exerciseMedia, exercises, measurementOptions, muscleGroups,
  workoutExercises, workoutSets, workoutTemplateExercises, workoutTemplates, workouts,
} from '../schema';

/**
 * Gym — the durable half.
 *
 * The deepest model in the app: a library, its media and links, templates that
 * group it, and the sessions actually performed. Ten tables.
 *
 * **The workout in progress is not here.** It lives in `stores/workout.ts`,
 * because what it holds is half-typed text — `reps: '8'`, `weightKg: '77.'` —
 * and a half-typed number is not data. It becomes rows at the moment it is
 * finished, which is when `finishWorkout` below runs. The cost of that choice
 * is stated there.
 */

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
 * Moves a group one place.
 *
 * The seven seeded groups are anatomy and do not change, but their *order* is a
 * preference — which is exactly why they live in a table with a `sort_order`
 * rather than in a hardcoded array that could not hold one.
 */
/**
 * Renames a muscle group.
 *
 * Nothing references a group by its name — exercises hold `muscle_group_id` —
 * so this is a label change and every exercise filed under it stays filed.
 * A blank name is ignored rather than written: a group with no name is
 * unreachable in every picker that lists it.
 */
export function renameMuscleGroup(id: string, name: string): void {
  const trimmed = name.trim();
  if (trimmed.length === 0) return;
  db.update(muscleGroups)
    .set({ name: trimmed, updatedAt: stamp() })
    .where(eq(muscleGroups.id, id))
    .run();
}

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
  return rows.map((row) => ({ ...row, links: byExercise.get(row.id) ?? [] }));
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

/* ------------------------------------------------------------------ media */

export function exerciseMediaQuery() {
  return db
    .select()
    .from(exerciseMedia)
    .where(isNull(exerciseMedia.deletedAt))
    .orderBy(exerciseMedia.sortOrder);
}

/**
 * Where attached photos and clips live.
 *
 * Inside the app's document directory, which is backed up and survives app
 * updates — unlike the cache, which the OS empties whenever it wants to.
 */
const MEDIA_DIRECTORY = 'exercise-media';

function mediaDirectory(): Directory {
  const directory = new Directory(Paths.document, MEDIA_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true });
  return directory;
}

/**
 * Rebuilds the full path to a stored file.
 *
 * **Resolved at render time, never stored.** iOS changes the app's container
 * path between updates, so an absolute path written today silently points
 * nowhere after the next release — months later, with no error and no way to
 * tell which update broke it. Only the filename is in the database; this puts
 * it back together against wherever the container happens to be now.
 */
export function mediaUri(filename: string): string {
  return new File(mediaDirectory(), filename).uri;
}

/**
 * Attaches a picked photo or clip, copying it somewhere it will survive.
 *
 * The picker hands back a **temporary** URI — a file the OS is free to purge
 * as soon as the picker closes, and which on Android may be a content:// URI
 * that means nothing to a later launch. Storing that URI is trap 5 in
 * `docs/principles.md`: the attachment looks fine until the day it does not, and
 * nothing reports it.
 *
 * So the file is copied into the app's own storage first and **only its name**
 * is written down.
 */
export function addExerciseMedia(
  exerciseId: string,
  kind: 'image' | 'video',
  uri: string,
): void {
  const now = stamp();
  const entity = newEntity(now);

  // The extension is kept so the OS and `expo-image` can still tell what the
  // file is; the name itself is the row id, which is already unique.
  const source = new File(uri);
  const extension = source.name.includes('.')
    ? source.name.slice(source.name.lastIndexOf('.'))
    : (kind === 'image' ? '.jpg' : '.mp4');
  const filename = `${entity.id}${extension}`;

  source.copySync(new File(mediaDirectory(), filename));

  const existing = db
    .select({ sortOrder: exerciseMedia.sortOrder })
    .from(exerciseMedia)
    .where(and(eq(exerciseMedia.exerciseId, exerciseId), isNull(exerciseMedia.deletedAt)))
    .all();
  const sortOrder = existing.length > 0
    ? Math.max(...existing.map((row) => row.sortOrder)) + 1
    : 0;

  db.insert(exerciseMedia)
    .values({ ...entity, exerciseId, kind, filename, sortOrder })
    .run();
}

/**
 * Detaches a photo or clip, and deletes the file with it.
 *
 * A tombstoned row whose file stayed behind would leak storage that nothing
 * ever points at again — there is no undo on media, so there is nothing the
 * file could be wanted for.
 */
export function removeExerciseMedia(mediaId: string): void {
  const now = stamp();
  const rows = db
    .select({ filename: exerciseMedia.filename })
    .from(exerciseMedia)
    .where(eq(exerciseMedia.id, mediaId))
    .limit(1)
    .all();

  db.update(exerciseMedia)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(exerciseMedia.id, mediaId))
    .run();

  if (rows.length > 0) {
    const file = new File(mediaDirectory(), rows[0].filename);
    if (file.exists) file.delete();
  }
}

export function groupMedia(
  rows: { id: string; exerciseId: string; kind: string; filename: string }[],
): Record<string, DraftMedia[]> {
  const byExercise: Record<string, DraftMedia[]> = {};
  for (const row of rows) {
    (byExercise[row.exerciseId] ??= []).push({
      id: row.id,
      kind: row.kind as 'image' | 'video',
      uri: mediaUri(row.filename),
    });
  }
  return byExercise;
}

/* -------------------------------------------------------------- templates */

export function templatesQuery() {
  return db
    .select()
    .from(workoutTemplates)
    .where(and(isNull(workoutTemplates.deletedAt), isNull(workoutTemplates.archivedAt)))
    .orderBy(workoutTemplates.sortOrder);
}

export function templateExercisesQuery() {
  return db
    .select({
      templateId: workoutTemplateExercises.templateId,
      exerciseId: workoutTemplateExercises.exerciseId,
    })
    .from(workoutTemplateExercises)
    .where(isNull(workoutTemplateExercises.deletedAt))
    .orderBy(workoutTemplateExercises.sortOrder);
}

type TemplateRow = Awaited<ReturnType<typeof templatesQuery>>[number];

export function assembleTemplates(
  rows: TemplateRow[],
  links: { templateId: string; exerciseId: string }[],
): WorkoutTemplate[] {
  const byTemplate = new Map<string, string[]>();
  for (const link of links) {
    const list = byTemplate.get(link.templateId) ?? [];
    list.push(link.exerciseId);
    byTemplate.set(link.templateId, list);
  }
  return rows.map((row) => ({ ...row, exerciseIds: byTemplate.get(row.id) ?? [] }));
}

export function addTemplate(input: {
  name: string; description: string;
  restSeconds: number | null; plannedMinutes: number | null;
}): string {
  const now = stamp();
  const entity = newEntity(now);
  const existing = templatesQuery().all();
  const sortOrder = existing.length > 0 ? existing[existing.length - 1].sortOrder + 1 : 0;

  db.insert(workoutTemplates)
    .values({
      ...entity,
      name: input.name,
      description: input.description,
      // Null, not the current default: a template with no opinion should follow
      // the setting as it changes, not a copy of what it was today.
      restSeconds: input.restSeconds,
      plannedMinutes: input.plannedMinutes,
      sortOrder,
      archivedAt: null,
    })
    .run();
  return entity.id;
}

export function updateTemplate(
  templateId: string,
  patch: Partial<Pick<WorkoutTemplate, 'name' | 'description' | 'restSeconds' | 'plannedMinutes'>>,
): void {
  db.update(workoutTemplates)
    .set({ ...patch, updatedAt: stamp() })
    .where(eq(workoutTemplates.id, templateId))
    .run();
}

export function renameTemplate(templateId: string, name: string): void {
  updateTemplate(templateId, { name });
}

export function deleteTemplate(templateId: string): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(workoutTemplates)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(workoutTemplates.id, templateId))
      .run();
    tx.update(workoutTemplateExercises)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(
        eq(workoutTemplateExercises.templateId, templateId),
        isNull(workoutTemplateExercises.deletedAt),
      ))
      .run();
  });
}

/** Undo for `deleteTemplate`. By id — rows have no array position to restore. */
export function restoreTemplate(templateId: string): void {
  const now = stamp();
  const rows = db
    .select({ deletedAt: workoutTemplates.deletedAt })
    .from(workoutTemplates)
    .where(eq(workoutTemplates.id, templateId))
    .limit(1)
    .all();
  if (rows.length === 0 || rows[0].deletedAt === null) return;
  const deletedAt = rows[0].deletedAt;

  db.transaction((tx) => {
    tx.update(workoutTemplates)
      .set({ deletedAt: null, updatedAt: now })
      .where(eq(workoutTemplates.id, templateId))
      .run();
    tx.update(workoutTemplateExercises)
      .set({ deletedAt: null, updatedAt: now })
      .where(and(
        eq(workoutTemplateExercises.templateId, templateId),
        eq(workoutTemplateExercises.deletedAt, deletedAt),
      ))
      .run();
  });
}

export function addExerciseToTemplate(templateId: string, exerciseId: string): void {
  const now = stamp();
  const existing = db
    .select({ id: workoutTemplateExercises.id })
    .from(workoutTemplateExercises)
    .where(and(
      eq(workoutTemplateExercises.templateId, templateId),
      eq(workoutTemplateExercises.exerciseId, exerciseId),
      isNull(workoutTemplateExercises.deletedAt),
    ))
    .all();
  if (existing.length > 0) return;

  const siblings = db
    .select({ sortOrder: workoutTemplateExercises.sortOrder })
    .from(workoutTemplateExercises)
    .where(and(
      eq(workoutTemplateExercises.templateId, templateId),
      isNull(workoutTemplateExercises.deletedAt),
    ))
    .all();
  const sortOrder = siblings.length > 0
    ? Math.max(...siblings.map((row) => row.sortOrder)) + 1
    : 0;

  db.insert(workoutTemplateExercises)
    .values({ ...newEntity(now), templateId, exerciseId, sortOrder })
    .run();
}

export function removeExerciseFromTemplate(templateId: string, exerciseId: string): void {
  const now = stamp();
  db.update(workoutTemplateExercises)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(
      eq(workoutTemplateExercises.templateId, templateId),
      eq(workoutTemplateExercises.exerciseId, exerciseId),
      isNull(workoutTemplateExercises.deletedAt),
    ))
    .run();
}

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
