import { useSyncExternalStore } from 'react';

/**
 * Which chart currently has a reading open, app-wide.
 *
 * Touching a chart pins a tooltip so the value can be read rather than
 * glimpsed while a finger is down. That is the right behaviour and it left a
 * card stuck on screen: nothing ever took the reading away again, so the panel
 * from a tap three scrolls ago was still sitting over the page.
 *
 * The web answer is a click-outside listener. There is no document here to
 * listen to, so the two halves are made explicit instead:
 *
 * - a chart calls `claim` when it is touched, which evicts whichever chart
 *   held the reading before — so tapping a second chart closes the first;
 * - `Screen` calls `requestClear` on any touch anywhere in the page, which
 *   closes the reading unless a chart claims it in the same gesture.
 *
 * **Why the clear is deferred by a tick.** A touch on a chart fires both: the
 * chart's own responder grant, and the page's bubbling touch handler. Which of
 * those runs first is an implementation detail of the responder system and not
 * something to build on. Scheduling the clear for after the current event
 * means the outcome no longer depends on that order at all — `claim` cancels
 * the pending clear whether it ran before or after `requestClear`.
 */

let focusedId: string | null = null;
let clearPending = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const chartFocus = {
  subscribe,

  /** Take the reading, closing whichever chart held it before. */
  claim(id: string): void {
    clearPending = false;
    if (focusedId === id) return;
    focusedId = id;
    emit();
  },

  /** Give it up — for a chart unmounting, or one told to let go. */
  release(id: string): void {
    if (focusedId !== id) return;
    focusedId = null;
    emit();
  },

  /**
   * A touch landed outside any chart, so close the open reading.
   *
   * Deferred so that a touch which *was* on a chart can claim first. Safe to
   * call on every touch in the app: with nothing open it does nothing.
   */
  requestClear(): void {
    if (focusedId === null) return;
    clearPending = true;
    setTimeout(() => {
      if (!clearPending) return;
      clearPending = false;
      if (focusedId === null) return;
      focusedId = null;
      emit();
    }, 0);
  },
};

/** True while this chart is the one holding an open reading. */
export function useChartFocus(id: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => focusedId === id,
    () => false,
  );
}
