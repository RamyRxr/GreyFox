/** What writing one value against one date should actually do. */
export type DatedWrite = 'ignore' | 'clear' | 'revive' | 'insert';

/**
 * The rule behind every "one value per day" column in this schema.
 *
 * Hours entries and body weights both hold at most one live row per key, and
 * both have to get four cases right:
 *
 * - **ignore** — clearing something that was never written. Writing a
 *   tombstone here would invent a deletion that never happened, and on a
 *   future sync that deletion would be replayed against another device.
 * - **clear** — a soft delete. The row stays so the deletion is a fact that
 *   can travel; a row that simply vanishes is indistinguishable from one
 *   that never existed, which is what makes a deletion undo itself the
 *   first time two devices meet.
 * - **revive** — re-entering a value where a tombstone sits. Inserting
 *   beside it instead would break the partial unique index the moment a
 *   value is cleared and typed again, which is a failure that only appears
 *   after a clear and therefore only in real use.
 * - **insert** — the ordinary first write.
 *
 * **Only the decision is shared, not the statement.** `setHourEntry` and
 * `setBodyWeight` had this logic written out twice — the second copied from
 * the first — and the next per-day field will be written by copying one of
 * them again. What they cannot share is the SQL: different tables, different
 * key columns, different value columns, and a generic version of that needs
 * either five callbacks or casts through Drizzle's builder types. Both are
 * worse than the repetition. Naming the rule and testing it is the part that
 * pays; the four lines of statement around it are not the part that goes
 * wrong.
 */
export function datedWrite(hasRow: boolean, hasValue: boolean): DatedWrite {
  if (!hasValue) return hasRow ? 'clear' : 'ignore';
  return hasRow ? 'revive' : 'insert';
}
