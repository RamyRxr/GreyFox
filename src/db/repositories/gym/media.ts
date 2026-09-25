import { and, eq, isNull } from 'drizzle-orm';
import { Directory, File, Paths } from 'expo-file-system';

import type { DraftMedia } from '@/types';
import { db } from '../../client';
import { newEntity, stamp } from '../../entity';
import { exerciseMedia } from '../../schema';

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
function mediaUri(filename: string): string {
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
