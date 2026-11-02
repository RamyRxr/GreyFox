import * as bodyRepo from '@/db/repositories/body';
import { DEFAULT_BODY_WEIGHT_KG, weightAt } from '@/lib';
import type { DateKey } from '@/types';

/**
 * The weight a session's calories are computed with: the latest logged on or
 * before its date, or the 70 kg default.
 *
 * `weightAt`, not `weightOn`. `weightOn` returns **0** when nothing is logged,
 * which would make every run cost 0 kcal and look like a bug in the model
 * rather than a missing weigh-in.
 *
 * Shared by the recorder and by sessions written or corrected by hand, so a
 * typed session and a recorded one on the same day are priced alike.
 */
export function sessionWeight(date: DateKey): { kg: number; isDefault: boolean } {
  const logged = weightAt(bodyRepo.bodyWeightsQuery().all(), date);
  return logged !== null && logged > 0
    ? { kg: logged, isDefault: false }
    : { kg: DEFAULT_BODY_WEIGHT_KG, isDefault: true };
}
