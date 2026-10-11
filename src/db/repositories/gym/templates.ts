import { and, eq, isNull } from 'drizzle-orm';

import { templateExerciseChanges } from '@/lib';
import type { WorkoutTemplate } from '@/types';
import { db } from '../../client';
import { newEntity, stamp } from '../../entity';
import { workoutTemplateExercises, workoutTemplates } from '../../schema';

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

/** What the template form edits, apart from the exercises. */
export interface TemplateFields {
  name: string;
  description: string;
  restSeconds: number | null;
  plannedMinutes: number | null;
}

function addTemplate(input: TemplateFields): string {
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

function updateTemplate(templateId: string, patch: TemplateFields): void {
  db.update(workoutTemplates)
    .set({ ...patch, updatedAt: stamp() })
    .where(eq(workoutTemplates.id, templateId))
    .run();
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

/**
 * Saves a template as the form has it — its fields, and its exercises made to
 * match the list chosen (see `templateExerciseChanges`). `templateId` null
 * adds a new one. Returns the template's id.
 *
 * **Every place that saves a template calls this.** There were four copies —
 * the Gym tab, the workout builder, Gym settings and "save as template" — and
 * the Gym settings one had stopped passing the exercises on, so an edit there
 * kept the old list and said nothing.
 *
 * **One transaction**, so a failure halfway leaves the template as it was
 * rather than renamed with half its exercises. The writes below go through
 * `db`, which is the same single synchronous connection this transaction
 * opened, so they commit or roll back with it.
 */
export function saveTemplate(
  templateId: string | null,
  { exerciseIds, ...fields }: TemplateFields & { exerciseIds: readonly string[] },
): string {
  return db.transaction(() => {
    const id = templateId ?? addTemplate(fields);
    if (templateId !== null) updateTemplate(templateId, fields);

    const stored = templateId === null
      ? []
      : templateExercisesQuery().all()
        .filter((link) => link.templateId === templateId)
        .map((link) => link.exerciseId);
    const { remove, add } = templateExerciseChanges(stored, exerciseIds);
    for (const exerciseId of remove) removeExerciseFromTemplate(id, exerciseId);
    for (const exerciseId of add) addExerciseToTemplate(id, exerciseId);
    return id;
  });
}
