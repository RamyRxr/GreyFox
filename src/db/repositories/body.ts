import { eq, isNull } from 'drizzle-orm';

import { db } from '../client';
import { datedWrite } from '../dated-write';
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
 * Which of the four things to do is `datedWrite`'s decision — the same rule
 * `setHourEntry` follows, and the reasons each branch exists are written out
 * there rather than twice.
 */
export function setBodyWeight(date: DateKey, kg: number | null): void {
  const now = stamp();
  const existing = db
    .select({ id: bodyWeights.id })
    .from(bodyWeights)
    .where(eq(bodyWeights.entryDate, date))
    .limit(1)
    .all();

  switch (datedWrite(existing.length > 0, kg !== null)) {
    case 'ignore':
      return;
    case 'clear':
      db.update(bodyWeights)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(bodyWeights.id, existing[0].id))
        .run();
      return;
    case 'revive':
      db.update(bodyWeights)
        .set({ kg: kg as number, deletedAt: null, updatedAt: now })
        .where(eq(bodyWeights.id, existing[0].id))
        .run();
      return;
    case 'insert':
      db.insert(bodyWeights)
        .values({ ...newEntity(now), entryDate: date, kg: kg as number })
        .run();
  }
}
