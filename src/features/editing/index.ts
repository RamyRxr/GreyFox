import { useCallback, useRef, useState } from 'react';

/**
 * An edit session that can be discarded.
 *
 * The app writes through immediately — a typed value reaches the store on
 * every keystroke, and archiving a category takes effect the moment it is
 * tapped. That is deliberate: a logging app that can lose an entry to a
 * forgotten Save is a worse app. But it means edit mode had no way back, and
 * "Done" was the only exit, which made it a button that appeared to commit
 * something while actually committing nothing.
 *
 * This restores the missing half. `begin` photographs whatever the caller says
 * matters, `discard` puts it back, `done` throws the photograph away.
 *
 * Snapshots are shallow copies of already-immutable state. Every writer in the
 * store replaces objects rather than mutating them, so holding the old array
 * is enough to hold the old world — no deep clone needed. If a writer ever
 * starts mutating in place, this breaks silently, which is one more reason the
 * store never mutates.
 *
 * `take` and `put` are ordinary dependencies rather than being stashed in
 * refs. An earlier version used the latest-ref trick to keep the returned
 * callbacks stable across renders; that writes to a ref during render, which
 * React forbids, and it bought nothing — the callbacks go to a component that
 * is not memoised, so a fresh identity costs a comparison and no re-render.
 */
export function useEditSession<T>(take: () => T, put: (snapshot: T) => void) {
  const [editing, setEditing] = useState(false);
  const snapshot = useRef<T | null>(null);

  const begin = useCallback(() => {
    snapshot.current = take();
    setEditing(true);
  }, [take]);

  const done = useCallback(() => {
    snapshot.current = null;
    setEditing(false);
  }, []);

  const discard = useCallback(() => {
    if (snapshot.current !== null) put(snapshot.current);
    snapshot.current = null;
    setEditing(false);
  }, [put]);

  /** For the single control that opens and closes the session. */
  const toggle = useCallback(() => {
    // The updater form reads the live value instead of closing over `editing`,
    // so a double tap cannot act on a stale one.
    setEditing((current) => {
      if (current) {
        snapshot.current = null;
        return false;
      }
      snapshot.current = take();
      return true;
    });
  }, [take]);

  return { editing, begin, done, discard, toggle };
}
