import { eq, isNotNull } from 'drizzle-orm';
import { randomUUID } from 'expo-crypto';

import { isStoredFileName } from '@/lib';
import { db } from '../client';
import { stamp } from '../entity';
import {
  FOOD_IMAGE_FOLDER, copyIntoFolder, deleteFromFolder, fileExists, mediaFolder, mediaUri,
} from '../media-files';
import { foods } from '../schema';

/**
 * A food's photo: the app's own copy, in `food-images/`.
 *
 * `foods.image_uri` holds that copy's **name** only — trap 5 in
 * `docs/principles.md`. It used to hold the picker's temporary path itself,
 * which the phone was free to delete, and which no backup carried.
 */

/** Where food photos are kept, as the URI a form shows them through. */
export function foodImageFolderUri(): string {
  return mediaFolder(FOOD_IMAGE_FOLDER).uri;
}

/**
 * The URI to show a stored photo through.
 *
 * A value written before photos were copied in is a full path, and is handed
 * back as it is: if the file is still there it shows, and the launch copies
 * it in (see `adoptLegacyFoodImages`).
 */
export function foodImageUri(stored: string): string {
  return isStoredFileName(stored) ? mediaUri(FOOD_IMAGE_FOLDER, stored) : stored;
}

/**
 * Copies a picked photo in and returns its name.
 *
 * A new name every time, never the food's id: the image loader caches by URI,
 * so a replaced photo saved under the old name would keep showing the old one.
 * Throws when the copy fails, before anything is written.
 */
export function storeFoodImage(source: string): string {
  return copyIntoFolder(source, FOOD_IMAGE_FOLDER, randomUUID(), '.jpg');
}

/**
 * Deletes the app's copy. The gallery's original, if there still is one, is
 * never touched. A full path from before is not the app's file, so it is left.
 */
export function deleteFoodImage(stored: string | null): void {
  if (stored !== null && isStoredFileName(stored)) deleteFromFolder(FOOD_IMAGE_FOLDER, stored);
}

/** The name of a food's stored photo, or null. */
export function foodImageName(foodId: string): string | null {
  const rows = db
    .select({ imageUri: foods.imageUri })
    .from(foods)
    .where(eq(foods.id, foodId))
    .limit(1)
    .all();
  return rows[0]?.imageUri ?? null;
}

/**
 * Copies in every food photo still stored as a picker path. Run at launch;
 * returns how many rows it changed.
 *
 * Each one is copied while its file is still there and renamed in the row. One
 * whose file is already gone is cleared instead: it can never show again, and
 * an empty square says that more honestly than a broken image. A copy that
 * fails while the file *is* there — a full disk — leaves the row alone for the
 * next launch to try again. Deleted foods are included, because an undo or a
 * restore can bring them back.
 *
 * Once every row holds a name this finds nothing, so it costs one query.
 */
export function adoptLegacyFoodImages(): number {
  const rows = db
    .select({ id: foods.id, imageUri: foods.imageUri })
    .from(foods)
    .where(isNotNull(foods.imageUri))
    .all()
    .filter((row): row is { id: string; imageUri: string } =>
      row.imageUri !== null && !isStoredFileName(row.imageUri));

  let changed = 0;
  for (const row of rows) {
    let name: string | null;
    try {
      name = storeFoodImage(row.imageUri);
    } catch {
      if (fileExists(row.imageUri)) continue;
      name = null;
    }
    db.update(foods)
      .set({ imageUri: name, updatedAt: stamp() })
      .where(eq(foods.id, row.id))
      .run();
    changed += 1;
  }
  return changed;
}
