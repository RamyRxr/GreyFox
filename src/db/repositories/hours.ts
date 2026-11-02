import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import { nameToStore } from '@/i18n/built-in';
import { todayKey } from '@/lib/streak';
import type { DateKey, HourCategory } from '@/types';
import { db } from '../client';
import { datedWrite, targetWrite } from '../dated-write';
import { newEntity, stamp } from '../entity';
import { hourCategories, hourCategoryTargets, hourEntries } from '../schema';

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

/**
 * Every live goal change, for every category.
 *
 * All of them rather than one day's, because the answer for a day depends on
 * the change before it, and because Graphs needs a whole period's worth at
 * once. It is a handful of rows per category. See `lib/target-history.ts`.
 *
 * Archived categories are included: last month's chart still measures an
 * archived category against the goal it had last month.
 */
export function targetsQuery() {
  return db
    .select({
      categoryId: hourCategoryTargets.categoryId,
      effectiveFrom: hourCategoryTargets.effectiveFrom,
      value: hourCategoryTargets.value,
    })
    .from(hourCategoryTargets)
    .where(isNull(hourCategoryTargets.deletedAt));
}

/* ----------------------------------------------------------------- writes */

/**
 * Sets, changes or clears one category's hours for one day.
 *
 * Which of the four things to do is `datedWrite`'s decision, and the reason
 * each branch exists is written out there — body weights follow the same
 * rule and it used to be spelled out in both.
 */
export function setHourEntry(categoryId: string, date: DateKey, hours: number | null): void {
  const now = stamp();
  const existing = db
    .select({ id: hourEntries.id })
    .from(hourEntries)
    .where(and(eq(hourEntries.categoryId, categoryId), eq(hourEntries.entryDate, date)))
    .limit(1)
    .all();

  switch (datedWrite(existing.length > 0, hours !== null)) {
    case 'ignore':
      return;
    case 'clear':
      db.update(hourEntries)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(hourEntries.id, existing[0].id))
        .run();
      return;
    case 'revive':
      db.update(hourEntries)
        .set({ hours: hours as number, deletedAt: null, updatedAt: now })
        .where(eq(hourEntries.id, existing[0].id))
        .run();
      return;
    case 'insert':
      db.insert(hourEntries)
        .values({ ...newEntity(now), categoryId, entryDate: date, hours: hours as number })
        .run();
  }
}

/* ------------------------------------------------------------- stopwatch */

/** Starts a category's stopwatch at `startedAt`. See `lib/hour-timer.ts`. */
export function startHourTimer(categoryId: string, startedAt: string): void {
  db.update(hourCategories)
    .set({ timerStartedAt: startedAt, updatedAt: stamp() })
    .where(eq(hourCategories.id, categoryId))
    .run();
}

/**
 * Stops a category's stopwatch: each day's new total written, and the start
 * cleared, together — so a stopwatch is never both logged and still running.
 * `writes` is `stopwatchWrites`' decision; a day it found no room in is
 * left alone.
 */
export function stopHourTimer(
  categoryId: string,
  writes: readonly { date: DateKey; hours: number; added: number }[],
): void {
  db.transaction(() => {
    for (const write of writes) {
      if (write.added > 0) setHourEntry(categoryId, write.date, write.hours);
    }
    db.update(hourCategories)
      .set({ timerStartedAt: null, updatedAt: stamp() })
      .where(eq(hourCategories.id, categoryId))
      .run();
  });
}

/**
 * A new category, and its first goal if it was given one.
 *
 * The goal starts **today**, not at the beginning of time. The category did
 * not exist yesterday, so yesterday had no goal for it — and a new goal
 * reaching into the past is precisely what goal history exists to prevent.
 * Hours logged against an earlier day are still welcome; they are simply
 * measured against no goal.
 */
export function addHourCategory(
  name: string,
  color: string,
  target: number | null = null,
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

  db.transaction((tx) => {
    tx.insert(hourCategories)
      .values({
        ...entity,
        name,
        color,
        showOnGraph: true,
        showTargetOnGraph: true,
        sortOrder,
        archivedAt: null,
      })
      .run();

    if (target !== null) {
      tx.insert(hourCategoryTargets)
        .values({
          ...newEntity(now),
          categoryId: entity.id,
          effectiveFrom: todayKey(),
          value: target,
        })
        .run();
    }
  });

  return entity.id;
}

/**
 * Name and colour. The goal is not here — it has a date; see `setHourTarget`.
 *
 * A name sent back exactly as the screen translated it keeps the built-in one
 * underneath — see `nameToStore`.
 */
export function updateHourCategory(
  id: string,
  patch: Partial<Pick<HourCategory, 'name' | 'color'>>,
): void {
  const stored = patch.name === undefined ? undefined : db
    .select({ name: hourCategories.name })
    .from(hourCategories)
    .where(eq(hourCategories.id, id))
    .get()?.name;
  const name = patch.name === undefined || stored === undefined
    ? patch.name
    : nameToStore('hourCategory', stored, patch.name);
  db.update(hourCategories)
    .set({ ...patch, name, updatedAt: stamp() })
    .where(eq(hourCategories.id, id))
    .run();
}

/**
 * Sets a category's goal from `from` onward. Refuses a past day.
 *
 * What to write is `targetWrite`'s decision, and the reason for each outcome
 * is written out there — nutrition goals follow the same rule.
 *
 * The budget is not checked here. It depends on which categories are live and
 * on what the screen is showing while you type, so the caller checks it with
 * `fitsFrom` before calling this — see `use-hours-panel`.
 */
export function setHourTarget(categoryId: string, from: DateKey, value: number | null): void {
  const now = stamp();
  db.transaction((tx) => {
    const rows = tx
      .select({
        id: hourCategoryTargets.id,
        effectiveFrom: hourCategoryTargets.effectiveFrom,
        value: hourCategoryTargets.value,
        deletedAt: hourCategoryTargets.deletedAt,
      })
      .from(hourCategoryTargets)
      .where(eq(hourCategoryTargets.categoryId, categoryId))
      .all();

    const write = targetWrite(rows, from, value);
    switch (write.action) {
      case 'ignore':
        return;
      case 'clear':
        tx.update(hourCategoryTargets)
          .set({ deletedAt: now, updatedAt: now })
          .where(eq(hourCategoryTargets.id, write.rowId))
          .run();
        return;
      case 'revive':
        tx.update(hourCategoryTargets)
          .set({ value, deletedAt: null, updatedAt: now })
          .where(eq(hourCategoryTargets.id, write.rowId))
          .run();
        return;
      case 'insert':
        tx.insert(hourCategoryTargets)
          .values({ ...newEntity(now), categoryId, effectiveFrom: from, value })
          .run();
    }
  });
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
  /**
   * Every live goal change, whole rows. Edit mode is where goals are typed,
   * so a Discard that put back the names and hours but not the goal would
   * keep exactly the mistake it was pressed to undo.
   */
  targets: (typeof hourCategoryTargets.$inferSelect)[];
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
  // Only changes whose category comes back with the snapshot — putting back a
  // change for a category that is not being restored would point at nothing.
  const kept = new Set(categories.map((category) => category.id));
  const targets = db
    .select()
    .from(hourCategoryTargets)
    .where(isNull(hourCategoryTargets.deletedAt))
    .all()
    .filter((row) => kept.has(row.categoryId));
  return { categories, entries, targets };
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
    // Children before parents on the way out, parents first on the way back
    // in: both tables below point at a category.
    tx.delete(hourCategoryTargets).run();
    tx.delete(hourEntries).run();
    tx.delete(hourCategories).run();

    if (snapshot.categories.length > 0) {
      tx.insert(hourCategories).values(snapshot.categories).run();
    }
    if (snapshot.targets.length > 0) {
      tx.insert(hourCategoryTargets).values(snapshot.targets).run();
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
