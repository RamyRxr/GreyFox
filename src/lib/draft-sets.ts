import type { DraftPart, DraftSet } from '@/types';

/**
 * The sets of an exercise while they are being typed, and the rules for
 * changing them.
 *
 * Every function returns a new list and leaves the one it was given alone:
 * the workout store keeps the old one until the new one is saved, and a set
 * edited in place would change under it.
 *
 * These lived inside the set logger screen, where nothing could test them —
 * and they are the rules that decide what a drop set *is*.
 */

/** One part with nothing typed into it yet. */
export function emptyPart(): DraftPart {
  return { reps: '', weightKg: '' };
}

/** One empty set. */
export function emptyDraftSet(): DraftSet {
  return { parts: [emptyPart()] };
}

/**
 * A new set on the end, **empty**.
 *
 * It used to copy the previous one, which looked helpful and was not: the
 * numbers were already filled in, so a set you had not done yet counted as
 * logged, and correcting them meant clearing a field before typing. The
 * suggestion is offered instead as a placeholder and a one-tap repeat — see
 * `withRepeat` — so nothing is recorded until it is chosen.
 */
export function withNewSet(sets: readonly DraftSet[]): DraftSet[] {
  return [...sets, emptyDraftSet()];
}

/** Every set but the one at `index`. */
export function withoutSet(sets: readonly DraftSet[], index: number): DraftSet[] {
  return sets.filter((_, i) => i !== index);
}

/**
 * A drop added to the set at `index`.
 *
 * **One set, not two.** Stripping a plate and going again without racking
 * the bar is a single set with two pieces of work in it. Logging it as two
 * sets says something that did not happen — a rest between them — and makes
 * a five-set session read as ten. So the parts live inside the set and share
 * its number, and the chart draws them as one bar in two shades.
 */
export function withNewPart(sets: readonly DraftSet[], index: number): DraftSet[] {
  return sets.map((set, i) => (i === index ? { parts: [...set.parts, emptyPart()] } : set));
}

/**
 * The set at `index` without the part at `partIndex`.
 *
 * Removing the only part would leave a set with nothing in it, so the set goes
 * with it: a set's `parts` is never empty.
 */
export function withoutPart(
  sets: readonly DraftSet[],
  index: number,
  partIndex: number,
): DraftSet[] {
  const set = sets[index];
  if (!set || set.parts.length <= 1) return withoutSet(sets, index);
  return sets.map((item, i) => (
    i === index ? { parts: item.parts.filter((_, p) => p !== partIndex) } : item
  ));
}

/** One field of one part changed to `text`, exactly as typed. */
export function withPartValue(
  sets: readonly DraftSet[],
  index: number,
  partIndex: number,
  key: keyof DraftPart,
  text: string,
): DraftSet[] {
  return sets.map((set, i) => (
    i === index
      ? { parts: set.parts.map((part, p) => (p === partIndex ? { ...part, [key]: text } : part)) }
      : set
  ));
}

/**
 * The set at `index` filled from a suggested set, so a repeat is one tap.
 *
 * Only the first part: a repeat is of the work, and the drops after it are
 * yours to add. On a bodyweight exercise the weight stays empty — there is
 * nothing to type there, and a stored zero would read as a weight.
 */
export function withRepeat(
  sets: readonly DraftSet[],
  index: number,
  from: { reps: number; weightKg: number },
  bodyweight: boolean,
): DraftSet[] {
  return sets.map((set, i) => (
    i === index
      ? {
          parts: set.parts.map((part, p) => (
            p === 0
              ? { reps: String(from.reps), weightKg: bodyweight ? '' : String(from.weightKg) }
              : part
          )),
        }
      : set
  ));
}
