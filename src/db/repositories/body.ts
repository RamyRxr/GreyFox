import { eq, isNull } from 'drizzle-orm';

import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { bodyWeights } from '../schema';
import type { DateKey } from '@/types';

/* ----------------------------------------------------------------- reads */

/**
 * Every weigh-in, oldest first.
 *
 * The whole log rather than the latest row, because volume is scored against
 * the weight you were on the day of the session — see `weightOn`. One
 * person's weigh-ins are a few hundred rows at most, so there is nothing to
 * gain by asking the database to find the right one per session.
 */
export function bodyWeightsQuery() {
  return db
    .select({ entryDate: bodyWeights.entryDate, kg: bodyWeights.kg })
    .from(bodyWeights)
    .where(isNull(bodyWeights.deletedAt))
    .orderBy(bodyWeights.entryDate);
}

/* ---------------------------------------------------------------- writes */

/**
 * Records, changes or clears what you weighed on one day.
 *
 * The same three-branch shape as `setHourEntry`, and for the same reasons:
 * clearing writes a tombstone rather than removing the row, and re-entering a
 * value revives that tombstone instead of inserting beside it, so a date
 * never holds more than one live row however many times it is retyped.
 */
export function setBodyWeight(date: DateKey, kg: number | null): void {
  const now = stamp();
  const existing = db
    .select({ id: bodyWeights.id })
    .from(bodyWeights)
    .where(eq(bodyWeights.entryDate, date))
    .limit(1)
    .all();

  if (kg === null) {
    if (existing.length === 0) return;
    db.update(bodyWeights)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(bodyWeights.id, existing[0].id))
      .run();
    return;
  }

  if (existing.length > 0) {
    db.update(bodyWeights)
      .set({ kg, deletedAt: null, updatedAt: now })
      .where(eq(bodyWeights.id, existing[0].id))
      .run();
    return;
  }

  db.insert(bodyWeights)
    .values({ ...newEntity(now), entryDate: date, kg })
    .run();
}
