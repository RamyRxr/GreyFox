import type { WorkoutSet } from '@/types';

/**
 * Personal records.
 *
 * A PR is derived by comparing against everything that came before it, never
 * stored — a stored "best" would go stale the first time an old set was
 * corrected downward, and nothing would notice.
 */

/** True when `weightKg` beats every set in `history`. */
export function isWeightRecord(weightKg: number, history: readonly WorkoutSet[]): boolean {
  if (weightKg <= 0) return false;
  return history.every((set) => set.weightKg < weightKg);
}
