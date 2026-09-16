import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import type { DateKey, HourCategory } from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { hourCategories, hourEntries } from '../schema';

/**
 * Hours, as SQL.
 *
 * ## Why reads are builders and writes are functions
 *
 * `useLiveQuery` takes an unexecuted query and re-runs it whenever the table
 * behind it changes. So a read here returns the *builder* and the hook decides
 * when it runs; returning rows instead would mean running the query once, at
 * module scope, and never again.
 *
 * Writes have no such constraint and are ordinary synchronous calls — the
 * `expo-sqlite` driver is synchronous, and the file is local.
 *
 * ## `deleted_at` is not optional on a read
 *
 * Every query filters tombstones. Forgetting the filter does not fail; it
 * quietly returns rows the user deleted, in a list that otherwise looks
 * right. That is the single easiest mistake to make in this file.
 */

/* ------------------------------------------------------------------ reads */

/** Live, unarchived, in the user's order — what entry screens and pickers show. */
export function liveCategoriesQuery() {
  return db
    .select()
    .from(hourCategories)
    .where(and(isNull(hourCategories.deletedAt), isNull(hourCategories.archivedAt)))
    .orderBy(hourCategories.sortOrder);
}

/**
 * Every category including archived ones.
 *
 * Historical charts need these: an archived category still owns the hours it
 * was logged against, and dropping it from a past week would silently change
 * numbers that were already true.
 */
export function allCategoriesQuery() {
  return db
    .select()
    .from(hourCategories)
    .where(isNull(hourCategories.deletedAt))
    .orderBy(hourCategories.sortOrder);
}

export function archivedCategoriesQuery() {
  return db
    .select()
    .from(hourCategories)
    .where(and(isNull(hourCategories.deletedAt), isNotNull(hourCategories.archivedAt)))
    .orderBy(hourCategories.sortOrder);
}

export function entriesForDateQuery(date: DateKey) {
  return db
    .select({ categoryId: hourEntries.categoryId, hours: hourEntries.hours })
    .from(hourEntries)
    .where(and(isNull(hourEntries.deletedAt), eq(hourEntries.entryDate, date)));
}

/** Every logged day, for the Home tab's week/month/year rollups. */
export function allEntriesQuery() {
  return db
    .select({
      entryDate: hourEntries.entryDate,
      categoryId: hourEntries.categoryId,
      hours: hourEntries.hours,
    })
    .from(hourEntries)
    .where(isNull(hourEntries.deletedAt));
}

/* ----------------------------------------------------------------- writes */

/**
 * Sets, changes or clears one category's hours for one day.
 *
 * **Clearing writes a tombstone rather than removing the row**, per the soft
 * delete convention — a row that simply vanishes is indistinguishable from one
 * that was never written, which is what makes a deletion undo itself the first
 * time two devices meet.
 *
 * **Re-logging revives that tombstone instead of inserting beside it.** Typing
 * a value, clearing it and typing it again is ordinary use, and inserting each
 * time would grow one row per keystroke-session for a single day. Reviving
 * keeps at most one row per `(category, date)` forever, which is also what the
 * partial unique index describes.
 */
export function setHourEntry(categoryId: string, date: DateKey, hours: number | null): void {
  const now = stamp();
  const existing = db
    .select({ id: hourEntries.id })
    .from(hourEntries)
    .where(and(eq(hourEntries.categoryId, categoryId), eq(hourEntries.entryDate, date)))
    .limit(1)
    .all();

  if (hours === null) {
    // Nothing logged and nothing to clear: writing a tombstone for a row that
    // never existed would invent a deletion.
    if (existing.length === 0) return;
    db.update(hourEntries)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(hourEntries.id, existing[0].id))
      .run();
    return;
  }

  if (existing.length > 0) {
    db.update(hourEntries)
      .set({ hours, deletedAt: null, updatedAt: now })
      .where(eq(hourEntries.id, existing[0].id))
      .run();
    return;
  }

  db.insert(hourEntries)
    .values({ ...newEntity(now), categoryId, entryDate: date, hours })
    .run();
}

export function addHourCategory(
  name: string,
  color: string,
  targetHoursPerDay: number | null = null,
): string {
  const now = stamp();
  const entity = newEntity(now);

  // Appended, not inserted: a new category belongs at the end of the list the
  // user arranged, and counting live rows would reuse a position still held by
  // an archived one.
  const last = db
    .select({ sortOrder: hourCategories.sortOrder })
    .from(hourCategories)
    .where(isNull(hourCategories.deletedAt))
    .orderBy(hourCategories.sortOrder)
    .all();
  const sortOrder = last.length > 0 ? last[last.length - 1].sortOrder + 1 : 0;

  db.insert(hourCategories)
    .values({
      ...entity,
      name,
      color,
      targetHoursPerDay,
      showOnGraph: true,
      showTargetOnGraph: true,
      sortOrder,
      archivedAt: null,
    })
    .run();

  return entity.id;
}

export function updateHourCategory(
  id: string,
  patch: Partial<Pick<HourCategory, 'name' | 'color' | 'targetHoursPerDay'>>,
): void {
  db.update(hourCategories)
    .set({ ...patch, updatedAt: stamp() })
    .where(eq(hourCategories.id, id))
    .run();
}

export function setHourCategoryOnGraph(id: string, showOnGraph: boolean): void {
  db.update(hourCategories)
    .set({ showOnGraph, updatedAt: stamp() })
    .where(eq(hourCategories.id, id))
    .run();
}

export function setHourCategoryTargetOnGraph(id: string, showTargetOnGraph: boolean): void {
  db.update(hourCategories)
    .set({ showTargetOnGraph, updatedAt: stamp() })
    .where(eq(hourCategories.id, id))
    .run();
}

/**
 * The two master switches on the Graphs screen.
 *
 * They write every category rather than storing one global flag, for the
 * reason the store recorded before them: a global would be a second answer to
 * the same question, and the first time it disagreed with the per-category
 * switches the screen would show one thing and the chart obey another.
 */
export function setAllHourCategoriesOnGraph(showOnGraph: boolean): void {
  db.update(hourCategories)
    .set({ showOnGraph, updatedAt: stamp() })
    .where(isNull(hourCategories.deletedAt))
    .run();
}

export function setAllHourTargetsOnGraph(showTargetOnGraph: boolean): void {
  db.update(hourCategories)
    .set({ showTargetOnGraph, updatedAt: stamp() })
    .where(isNull(hourCategories.deletedAt))
    .run();
}

export function reorderHourCategories(categoryIds: string[]): void {
  const now = stamp();
  db.transaction((tx) => {
    categoryIds.forEach((id, index) => {
      tx.update(hourCategories)
        .set({ sortOrder: index, updatedAt: now })
        .where(eq(hourCategories.id, id))
        .run();
    });
  });
}

/**
 * Archive, never delete.
 *
 * Removing a category logged against for months would take those months with
 * it. `archived_at` hides it from Today and from pickers while every hour it
 * owns stays in the history and in past charts.
 */
export function archiveHourCategory(id: string): void {
  const now = stamp();
  db.update(hourCategories)
    .set({ archivedAt: now, updatedAt: now })
    .where(eq(hourCategories.id, id))
    .run();
}

export function restoreHourCategory(id: string): void {
  db.update(hourCategories)
    .set({ archivedAt: null, updatedAt: stamp() })
    .where(eq(hourCategories.id, id))
    .run();
}

export function restoreAllHourCategories(): void {
  db.update(hourCategories)
    .set({ archivedAt: null, updatedAt: stamp() })
    .where(and(isNull(hourCategories.deletedAt), isNotNull(hourCategories.archivedAt)))
    .run();
}

/* -------------------------------------------------------------- snapshots */

export interface HoursSnapshot {
  categories: HourCategory[];
  entries: Record<DateKey, Record<string, number>>;
}

/**
 * Everything edit mode on Today is able to change.
 *
 * Both panels there write straight through — a typed value lands immediately,
 * archiving takes effect at once — which is right for a logging app but leaves
 * no way back from a mistap. Discard restores this.
 */
export function readHoursSnapshot(): HoursSnapshot {
  const categories = allCategoriesQuery().all();
  const entries: Record<DateKey, Record<string, number>> = {};
  for (const row of allEntriesQuery().all()) {
    (entries[row.entryDate] ??= {})[row.categoryId] = row.hours;
  }
  return { categories, entries };
}

/**
 * Puts the hours slice back exactly as the snapshot found it.
 *
 * Deliberately wholesale, matching the behaviour this replaces: the snapshot
 * is the whole slice, so restoring it is too. One transaction, so a discard
 * either happens or does not.
 *
 * Rows created after the snapshot was taken are removed by it. Nothing else
 * writes hours while Today's edit session is open — it is a modal session on
 * the one screen that owns them — so that is the intended meaning of Discard
 * rather than a case left unhandled.
 */
export function restoreHoursSnapshot(snapshot: HoursSnapshot): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.delete(hourEntries).run();
    tx.delete(hourCategories).run();

    if (snapshot.categories.length > 0) {
      tx.insert(hourCategories).values(snapshot.categories).run();
    }

    const rows = Object.entries(snapshot.entries).flatMap(([entryDate, byCategory]) =>
      Object.entries(byCategory).map(([categoryId, hours]) => ({
        ...newEntity(now),
        categoryId,
        entryDate,
        hours,
      })),
    );
    if (rows.length > 0) tx.insert(hourEntries).values(rows).run();
  });
}
