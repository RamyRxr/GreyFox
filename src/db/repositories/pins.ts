import { and, eq, isNull } from 'drizzle-orm';

import type { PinKind } from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { pins } from '../schema';

/**
 * Things pinned to the top of their own list.
 *
 * Ordered by `sort_order`, which is **pin order and not list order**. Pinning
 * four exercises and having them reshuffle on every render would defeat the
 * point of pinning them, so the newest pin goes last and the list stays stable
 * as it grows.
 */
export function pinsQuery() {
  return db
    .select({ kind: pins.kind, itemId: pins.itemId })
    .from(pins)
    .where(isNull(pins.deletedAt))
    .orderBy(pins.sortOrder);
}

export function groupPins(rows: { kind: string; itemId: string }[]): Record<PinKind, string[]> {
  const byKind: Record<PinKind, string[]> = {
    exercise: [], food: [], savedMeal: [], template: [],
  };
  for (const row of rows) {
    const list = byKind[row.kind as PinKind];
    if (list) list.push(row.itemId);
  }
  return byKind;
}

/**
 * Pins or unpins, whichever the current state is not.
 *
 * Unpinning writes a tombstone rather than removing the row, like every other
 * delete here. Re-pinning revives it and moves it to the end, because a pin you
 * removed and added back is a *new* pin — putting it back in its old position
 * would be a surprise, not a convenience.
 */
export function togglePin(kind: PinKind, itemId: string): void {
  const now = stamp();
  const existing = db
    .select({ id: pins.id, deletedAt: pins.deletedAt })
    .from(pins)
    .where(and(eq(pins.kind, kind), eq(pins.itemId, itemId)))
    .limit(1)
    .all();

  if (existing.length > 0 && existing[0].deletedAt === null) {
    db.update(pins)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(pins.id, existing[0].id))
      .run();
    return;
  }

  const live = db
    .select({ sortOrder: pins.sortOrder })
    .from(pins)
    .where(isNull(pins.deletedAt))
    .orderBy(pins.sortOrder)
    .all();
  const sortOrder = live.length > 0 ? live[live.length - 1].sortOrder + 1 : 0;

  if (existing.length > 0) {
    db.update(pins)
      .set({ deletedAt: null, sortOrder, updatedAt: now })
      .where(eq(pins.id, existing[0].id))
      .run();
    return;
  }

  db.insert(pins).values({ ...newEntity(now), kind, itemId, sortOrder }).run();
}
