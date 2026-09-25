import { useState } from 'react';

/**
 * One window's state: what it is showing, whether it is up, and how many
 * times it has been opened.
 *
 * `subject` outlives `open` on purpose — it is what the window still renders
 * while it slides away, and a subject cleared on dismiss blanks the window
 * and then animates an empty frame off the screen.
 *
 * `opens` counts openings, and nothing else. A form window's `key` is built
 * from it, so each open is a fresh mount and a draft abandoned last time does
 * not come back — while closing leaves the key alone, so the slide-out is not
 * cut short by a remount.
 */
export interface Sheet<T> {
  subject: T | null;
  open: boolean;
  opens: number;
  /** Opens the window on `subject`. */
  show: (subject: T) => void;
  /** Closes it, keeping the subject for the way out. */
  hide: () => void;
}

interface SheetState<T> {
  subject: T | null;
  open: boolean;
  opens: number;
}

/**
 * The state behind one window, written once.
 *
 * Six screens used to spell it out by hand, thirteen times between them —
 * each a chance to bump `opens` on close and cut an animation short, which
 * is a mistake nothing would catch but an eye on a phone.
 *
 * A window with nothing to show is `useSheet<void>()`, opened with `show()`.
 */
export function useSheet<T>(): Sheet<T> {
  const [state, setState] = useState<SheetState<T>>({ subject: null, open: false, opens: 0 });
  return {
    ...state,
    show: (subject: T) => setState((current) => ({ subject, open: true, opens: current.opens + 1 })),
    hide: () => setState((current) => ({ ...current, open: false })),
  };
}
