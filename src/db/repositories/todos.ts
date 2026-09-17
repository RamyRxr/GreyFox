import { and, eq, isNull } from 'drizzle-orm';

import type { DateKey, TodoItem, TodoQuadrant } from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import { todos } from '../schema';

/**
 * The day's task list.
 *
 * Per-day rather than a rolling list: the app is organised around calendar
 * days, and a task that quietly follows you forward for three weeks is a
 * different product.
 *
 * `quadrant` is null for a task written in the simple list and set for one
 * filed into the Eisenhower matrix. The two lists are separate, so null is a
 * first-class value rather than "not yet sorted".
 */

export function todosForDateQuery(date: DateKey) {
  return db
    .select()
    .from(todos)
    .where(and(isNull(todos.deletedAt), eq(todos.entryDate, date)))
    .orderBy(todos.sortOrder);
}

type TodoRow = Awaited<ReturnType<typeof todosForDateQuery>>[number];

export function assembleTodos(rows: TodoRow[]): TodoItem[] {
  return rows.map((row) => ({
    id: row.id,
    text: row.text,
    done: row.done,
    quadrant: row.quadrant as TodoQuadrant | null,
  }));
}

export function addTodo(date: DateKey, text: string, quadrant: TodoQuadrant | null = null): void {
  const now = stamp();
  const existing = todosForDateQuery(date).all();
  const sortOrder = existing.length > 0 ? existing[existing.length - 1].sortOrder + 1 : 0;

  db.insert(todos)
    .values({ ...newEntity(now), entryDate: date, text, done: false, quadrant, sortOrder })
    .run();
}

export function toggleTodo(id: string): void {
  const now = stamp();
  const rows = db
    .select({ done: todos.done })
    .from(todos)
    .where(eq(todos.id, id))
    .limit(1)
    .all();
  if (rows.length === 0) return;

  db.update(todos).set({ done: !rows[0].done, updatedAt: now }).where(eq(todos.id, id)).run();
}

export function removeTodo(id: string): void {
  const now = stamp();
  db.update(todos).set({ deletedAt: now, updatedAt: now }).where(eq(todos.id, id)).run();
}

/**
 * Moves a task one place within **the list it is shown in**.
 *
 * That qualifier is the whole subtlety. In the simple list the neighbours are
 * every task on the day; in the matrix they are only the tasks sharing this
 * one's quadrant. Swapping with the neighbouring row of the full ordering would
 * jump a task into a different box, which is why the swap is computed against
 * the filtered neighbours and then applied by id.
 */
export function moveTodo(date: DateKey, id: string, direction: -1 | 1): void {
  const all = todosForDateQuery(date).all();
  const subject = all.find((todo) => todo.id === id);
  if (!subject) return;

  const siblings = all.filter((todo) => todo.quadrant === subject.quadrant);
  const at = siblings.findIndex((todo) => todo.id === id);
  const swapWith = siblings[at + direction];
  if (!swapWith) return;

  const now = stamp();
  db.transaction((tx) => {
    tx.update(todos)
      .set({ sortOrder: swapWith.sortOrder, updatedAt: now })
      .where(eq(todos.id, subject.id))
      .run();
    tx.update(todos)
      .set({ sortOrder: subject.sortOrder, updatedAt: now })
      .where(eq(todos.id, swapWith.id))
      .run();
  });
}

/**
 * Commits a whole new order — what a finished drag produces.
 *
 * Anything the caller did not mention keeps its place at the end rather than
 * being dropped: a reorder must never be able to lose a task.
 */
export function reorderTodos(date: DateKey, ids: string[]): void {
  const all = todosForDateQuery(date).all();
  const mentioned = new Set(ids);
  const ordered = [...ids, ...all.filter((todo) => !mentioned.has(todo.id)).map((t) => t.id)];

  const now = stamp();
  db.transaction((tx) => {
    ordered.forEach((todoId, index) => {
      tx.update(todos)
        .set({ sortOrder: index, updatedAt: now })
        .where(eq(todos.id, todoId))
        .run();
    });
  });
}
