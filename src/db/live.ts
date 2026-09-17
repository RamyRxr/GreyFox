import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

/**
 * `useLiveQuery`, with its failure made impossible to ignore.
 *
 * The hook reports a failed query in `error` and then **stops updating
 * `data`**, which is left holding the `[]` it was initialised with. So reading
 * `data` alone turns a broken query into an empty list — and an empty list is
 * exactly what a day with nothing logged looks like. The screen would render
 * "nothing logged yet" over a database that is fine, or broken, with no way to
 * tell which.
 *
 * A wrong number that reports nothing is the one outcome this app cannot have,
 * so the error is rethrown and the boundary in `app/_layout.tsx` says so. A
 * query failing here means the database is in a state the app does not
 * understand; there is no sensible partial reading of that.
 *
 * ## Two more things about `useLiveQuery` that are silent when wrong
 *
 * **It is effect-based, so the first render always returns `[]`.** Callers
 * must treat that as "not loaded yet or genuinely empty" — there is no loading
 * state worth showing for a local file read, and no way to tell the two apart.
 *
 * **Its `deps` default to `[]`.** A query built from an argument — a date —
 * would subscribe once and then answer for that first date forever, returning
 * confidently wrong rows as you page through the week. Anything a query closes
 * over must be passed here.
 *
 * **It listens to exactly one table**: the one the query selects from. A shape
 * stitched from a parent and its children therefore needs one call per table,
 * or editing a child leaves the parent's list stale.
 */
export function useRows<T extends Parameters<typeof useLiveQuery>[0]>(
  query: T,
  deps?: unknown[],
): Awaited<T> {
  const { data, error } = useLiveQuery(query, deps);
  if (error) throw error;
  return data;
}
