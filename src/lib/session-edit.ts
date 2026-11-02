import type { DraftSet, SessionSet } from '@/types';

/**
 * A finished session's sets, turned back into the drafts the set editor types
 * into — so correcting a session uses the same set cards as logging one.
 *
 * Stored sets are one row per *part*, numbered by `setNumber`; consecutive
 * rows with the same number are one set and its drops. The editor saves
 * through `toWorkoutSets`, the same function a live workout finishes through,
 * so the round trip is the one already tested there.
 *
 * `decimal` is the language's separator: a French editor shows `77,5`, which
 * `parseNumber` reads back. A weight of 0 is an empty box, exactly as a
 * bodyweight set was typed.
 */
export function draftsFromSets(sets: readonly SessionSet[], decimal: string): DraftSet[] {
  const out: DraftSet[] = [];
  let current: number | null = null;
  for (const set of sets) {
    const part = {
      reps: String(set.reps),
      weightKg: set.weightKg === 0 ? '' : String(set.weightKg).replace('.', decimal),
    };
    if (set.setNumber === current && out.length > 0) {
      const last = out[out.length - 1];
      out[out.length - 1] = { parts: [...last.parts, part] };
    } else {
      out.push({ parts: [part] });
      current = set.setNumber;
    }
  }
  return out;
}
