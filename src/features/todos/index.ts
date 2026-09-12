import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { todayKey } from '@/lib';
import type { DateKey, TodoItem } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

export function useTodos(date: DateKey = todayKey()): TodoItem[] {
  const todos = useAppData((state) => state.todos);
  return useMemo(() => todos[date] ?? [], [todos, date]);
}

export function useAddTodo() {
  return useAppData((state) => state.addTodo);
}

export function useToggleTodo() {
  return useAppData((state) => state.toggleTodo);
}

export function useRemoveTodo() {
  return useAppData((state) => state.removeTodo);
}

/** Nudge a task one place within the list it is shown in. */
export function useMoveTodo() {
  return useAppData((state) => state.moveTodo);
}

/** Commit a whole new order — what a finished drag produces. */
export function useReorderTodos() {
  return useAppData((state) => state.reorderTodos);
}
