import { and, eq, isNull } from 'drizzle-orm';

import type { DraftMedia } from '@/types';
import { db } from '../../client';
import { newEntity, stamp } from '../../entity';
import {
  EXERCISE_MEDIA_FOLDER, copyIntoFolder, deleteFromFolder, mediaUri,
} from '../../media-files';
import { exerciseMedia } from '../../schema';
import { libraryMediaKey } from '@/lib/library-media';

/* ------------------------------------------------------------------ media */

export function exerciseMediaQuery() {
  return db
    .select()
    .from(exerciseMedia)
    .where(isNull(exerciseMedia.deletedAt))
    .orderBy(exerciseMedia.sortOrder);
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
 * is written down — see `media-files.ts`, which food photos share.
 */
export function addExerciseMedia(
  exerciseId: string,
  kind: 'image' | 'video',
  uri: string,
): void {
  const now = stamp();
  const entity = newEntity(now);

  // Named after the row id, which is already unique.
  const filename = copyIntoFolder(
    uri, EXERCISE_MEDIA_FOLDER, entity.id, kind === 'image' ? '.jpg' : '.mp4',
  );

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
 * Detaches a photo or clip, and deletes the app's copy with it. The gallery's
 * original, if there still is one, is never touched.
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

  // A library picture is part of the app, not a file in the folder: there is nothing to delete.
  if (rows.length > 0 && libraryMediaKey(rows[0].filename) === null) {
    deleteFromFolder(EXERCISE_MEDIA_FOLDER, rows[0].filename);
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
      // A library picture keeps its `library:` name; `mediaSource` turns it into the bundled image.
      uri: libraryMediaKey(row.filename) === null
        ? mediaUri(EXERCISE_MEDIA_FOLDER, row.filename)
        : row.filename,
    });
  }
  return byExercise;
}
