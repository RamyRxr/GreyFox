import { data as englishData } from '@/i18n/en/data';
import { canChangeTargetOn, isRedundantChange } from '@/lib/target-history';
import type { DateKey } from '@/types';

/**
 * A goal set on a day already past — refused by `targetWrite`.
 *
 * A class rather than a plain `Error` so `guard` can recognise it and say it
 * in the app's language. The message itself is English, for logs and tests:
 * this file stays free of the database, which `currentStrings()` reads, so the
 * rule here can be tested on its own.
 */
export class PastGoalError extends Error {
  constructor() {
    super(englishData.pastGoal);
    this.name = 'PastGoalError';
  }
}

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

/** One goal change as both goal tables store it, tombstones included. */
export interface StoredTargetChange {
  id: string;
  effectiveFrom: DateKey;
  value: number | null;
  deletedAt: string | null;
}

/** What setting a goal from one day should do, and to which row. */
export type TargetWrite =
  | { action: 'ignore' | 'insert' }
  | { action: 'clear' | 'revive'; rowId: string };

/**
 * The rule behind setting a goal from `from` onward. Hours categories and
 * nutrition fields both keep their goals this way, and each used to write it
 * out in full — the same forty lines, one copy away from drifting.
 *
 * **A past day keeps the goal it had.** A `from` before today is refused
 * here, where it cannot be forgotten, and `guard` turns the throw into an
 * alert instead of a silent no-op. Today and later are fine; a change applies
 * from that day until the owner's next change, if one is scheduled.
 *
 * Then `datedWrite`'s four outcomes, with "has a value" meaning "says
 * something new":
 *
 * - a goal equal to the one in effect the day before is **redundant** —
 *   typing the old goal back removes the change instead of storing a row
 *   that restates it;
 * - otherwise the change is written, reviving a tombstone if one sits on that
 *   day, so the partial unique index is never tripped.
 *
 * `rows` is every change of **one** owner, deleted ones included. This day's
 * row is the live one when there is one, so a day holding both a live row
 * and a tombstone edits the one actually in effect.
 */
export function targetWrite(
  rows: readonly StoredTargetChange[],
  from: DateKey,
  value: number | null,
): TargetWrite {
  if (!canChangeTargetOn(from)) throw new PastGoalError();

  const live = rows.filter((row) => row.deletedAt === null);
  const existing = live.find((row) => row.effectiveFrom === from)
    ?? rows.find((row) => row.effectiveFrom === from);
  const action = datedWrite(existing !== undefined, !isRedundantChange(live, from, value));

  if (action === 'ignore' || action === 'insert') return { action };
  // `datedWrite` only clears or revives a row that is there.
  return { action, rowId: existing!.id };
}
