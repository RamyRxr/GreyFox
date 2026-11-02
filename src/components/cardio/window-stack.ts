import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import type { DateKey } from '@/types';

/** The activity window's own view state, kept on the stack so it survives a window opened over it. */
export interface ActivityView {
  period: 'week' | 'month' | 'year';
  /** 0 is the current period, -1 the one before. */
  offset: number;
  /** Which session the route carousel is on. */
  page: number;
}

/** Every window the cardio surfaces open. */
export type CardioWindow =
  | { kind: 'start' }
  | { kind: 'live' }
  | { kind: 'summary'; sessionId: string }
  | { kind: 'details'; sessionId: string }
  | { kind: 'day'; date: DateKey }
  | { kind: 'all'; typeId: string | null }
  | { kind: 'activity'; typeId: string; view: ActivityView }
  /** A session typed in by hand (`sessionId` null, on `date`), or a finished one corrected. */
  | { kind: 'session-form'; sessionId: string | null; date: DateKey };

export type StackEntry = CardioWindow & { id: number };

export interface WindowStack {
  entries: readonly StackEntry[];
  top: StackEntry | null;
  /** Opens a window over whatever is showing. */
  open: (window: CardioWindow) => void;
  /** Closes the top window, showing the one under it again. */
  close: () => void;
  /** Swaps the top window for another — Start becomes Live, Live becomes the summary. */
  replace: (window: CardioWindow) => void;
  /** Rewrites one open window in place, keeping its identity. */
  update: (id: number, window: CardioWindow) => void;
  /** Closes every window. */
  clear: () => void;
}

/**
 * A stack of windows of which **only the top one is ever open**.
 *
 * Every window here is a native Modal, and two stacked Modals are what
 * misbehave on Android: the second can open behind the first, or take the
 * back button from it. The gym solved the same problem with one union value
 * for "which surface is up"; this is that, deepened into a stack, because
 * cardio's windows open from each other — an activity, then all its
 * sessions, then one session's details — and closing one should show the
 * one it was opened from, as it was left.
 *
 * Each entry has an id, which the host uses as a React key. Opening a window
 * therefore always starts it fresh, and a window underneath keeps whatever it
 * holds while it waits.
 */
export function useWindowStack(): WindowStack {
  const [entries, setEntries] = useState<readonly StackEntry[]>([]);
  const nextId = useRef(1);

  const make = useCallback((window: CardioWindow): StackEntry => {
    const id = nextId.current;
    nextId.current += 1;
    return { ...window, id };
  }, []);

  const open = useCallback(
    (window: CardioWindow) => setEntries((current) => [...current, make(window)]),
    [make],
  );
  const close = useCallback(() => setEntries((current) => current.slice(0, -1)), []);
  const replace = useCallback(
    (window: CardioWindow) => setEntries((current) => [...current.slice(0, -1), make(window)]),
    [make],
  );
  const clear = useCallback(() => setEntries([]), []);
  const update = useCallback(
    (id: number, window: CardioWindow) => setEntries((current) =>
      current.map((entry) => (entry.id === id ? { ...window, id } : entry))),
    [],
  );

  return useMemo(() => ({
    entries,
    top: entries.length > 0 ? entries[entries.length - 1] : null,
    open,
    close,
    replace,
    update,
    clear,
  }), [entries, open, close, replace, update, clear]);
}

/**
 * Closes a screen's windows when the screen stops being the one in front.
 *
 * Today's cardio page and the Cardio tab each keep their own stack, and both
 * stay mounted when you leave them. A window left open on one while the other
 * opens its own would be two native Modals up at once — the case the stack
 * exists to rule out — so leaving a screen closes what it had open. A running
 * session is not affected: closing its window never stops it.
 */
export function useCloseWindowsOnBlur(stack: WindowStack): void {
  const { clear } = stack;
  useFocusEffect(useCallback(() => clear, [clear]));
}
