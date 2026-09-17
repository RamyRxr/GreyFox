import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/todos';
import { todayKey } from '@/lib';
import type { DateKey, TodoItem } from '@/types';

/**
 * The day's task list, as screens see it.
 *
 * `useHourEntries` has the note on why a date must be passed as a dep: without
 * it the query subscribes once and answers for that first date forever.
 */

export function useTodos(date: DateKey = todayKey()): TodoItem[] {
  const rows = useRows(repo.todosForDateQuery(date), [date]);
  return useMemo(() => repo.assembleTodos(rows), [rows]);
}

export function useAddTodo() {
  return guard(repo.addTodo);
}

export function useToggleTodo() {
  return guard(repo.toggleTodo);
}

export function useRemoveTodo() {
  return guard(repo.removeTodo);
}

/** Nudge a task one place within the list it is shown in. */
export function useMoveTodo() {
  return guard(repo.moveTodo);
}

/** Commit a whole new order — what a finished drag produces. */
export function useReorderTodos() {
  return guard(repo.reorderTodos);
}
