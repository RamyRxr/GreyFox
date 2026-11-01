import { Alert } from 'react-native';

import { currentStrings } from '@/i18n/current';
import { PastGoalError } from './dated-write';

/**
 * Makes a failed write say so instead of crashing the screen.
 *
 * ## Why writes need this and reads do not
 *
 * A read that fails is rethrown and caught by the boundary in
 * `app/_layout.tsx` — React unwinds the render and shows the gate. **Event
 * handlers are not covered by that.** An error boundary catches errors thrown
 * during rendering; a `throw` inside `onChangeText` escapes React entirely and
 * becomes an unhandled exception: a red screen in development, and on a device
 * a crash with the typed value gone and nothing said about why.
 *
 * On an app where the phone holds the only copy of the data, a write that fails
 * invisibly is the worst outcome available. It looks exactly like a write that
 * worked.
 *
 * ## What it does not do
 *
 * It does not retry, and it does not pretend the write happened. The value is
 * lost either way — what changes is that you are told, while you are still
 * looking at the number you typed and can type it again.
 *
 * The realistic causes are a full disk, a constraint the app should not have
 * been able to violate, and a database locked by a write that has not finished.
 * None is recoverable here; all are worth interrupting for.
 *
 * The words are read when it fails, in the app's language at that moment. A
 * refusal the app makes itself — a goal on a past day, `PastGoalError` — is
 * said in that language too; a reason SQLite gives is shown as SQLite wrote it.
 *
 * ## What is deliberately left unguarded
 *
 * Writes that **return something the caller needs** — `addExercise` and the
 * other creates hand back a new row's id, `archiveExercise` hands back the
 * templates it pulled the exercise out of so the undo can put it back. Callers
 * use those immediately: to select the exercise just created, to tick on the
 * field just added, to restore exactly what was removed. Swallowing the
 * failure would hand back `undefined` and push `string | undefined` through
 * every form that creates something, where the only honest thing to do with it
 * is give up anyway.
 *
 * They are also the lower risk. A create goes through a form with a submit
 * button, and a failure there is visible — the sheet stays open and nothing
 * appears in the list. What this guards is the other kind: a value typed into a
 * cell that writes on every keystroke, where a silent failure looks exactly
 * like success.
 *
 * ## Why the wrapper is cached
 *
 * The feature hooks return these functions directly, and a fresh wrapper on
 * every render would be a new reference each time — breaking every `useMemo`
 * and `useCallback` downstream that lists one as a dependency. Keyed on the
 * original function, the same wrapper comes back every time.
 */
const wrappers = new WeakMap<object, unknown>();

export function guard<Args extends unknown[], Result>(
  fn: (...args: Args) => Result,
): (...args: Args) => Result | undefined {
  const cached = wrappers.get(fn);
  if (cached) return cached as (...args: Args) => Result | undefined;

  const wrapped = (...args: Args): Result | undefined => {
    try {
      return fn(...args);
    } catch (cause) {
      const t = currentStrings();
      Alert.alert(t.data.notSaved, reasonFor(cause, t.data.pastGoal));
      return undefined;
    }
  };

  wrappers.set(fn, wrapped);
  return wrapped;
}

/** What to say under the title: the app's own refusal in its words, anything else as given. */
function reasonFor(cause: unknown, pastGoal: string): string {
  // The name as well: a compiled subclass of Error does not always pass `instanceof`.
  if (cause instanceof PastGoalError || (cause instanceof Error && cause.name === 'PastGoalError')) {
    return pastGoal;
  }
  return cause instanceof Error ? cause.message : String(cause);
}
