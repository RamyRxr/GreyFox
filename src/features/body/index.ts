import { useCallback, useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as body from '@/db/repositories/body';
import { weightOn, weightTrend, type BodyWeightLog, type WeightTrend } from '@/lib';
import type { DateKey } from '@/types';

/**
 * Body weight, as screens see it.
 *
 * One number with two very different jobs, which is why it has a domain of
 * its own rather than living inside `features/gym`. On the Today screen it is
 * something you *write*, one row a day, alongside hours and nutrition.
 * Everywhere in the gym it is something read — the load a set of pull-ups
 * actually moved — and read for a *past* date, not for now.
 *
 * Keeping the whole log in memory is what makes the second job cheap: a few
 * hundred weigh-ins at most, and every session on a page can be scored
 * without a query each.
 */

/** Every weigh-in, oldest first. */
export function useBodyWeights(): BodyWeightLog[] {
  return useRows(body.bodyWeightsQuery());
}

/** What was weighed on exactly this day, or null if nothing was. */
export function useBodyWeight(date: DateKey): number | null {
  const log = useBodyWeights();
  return useMemo(
    () => log.find((entry) => entry.entryDate === date)?.kg ?? null,
    [log, date],
  );
}

/**
 * The weight in force on a given day — see `weightOn` for what "in force"
 * means, and why it is not simply the most recent one.
 */
export function useWeightOn(date: string): number {
  const log = useBodyWeights();
  return useMemo(() => weightOn(log, date), [log, date]);
}

/**
 * A function that answers `weightOn` for any date.
 *
 * For a screen scoring a whole history at once, where calling a hook per
 * session is not an option.
 */
export function useWeightResolver(): (date: string) => number {
  const log = useBodyWeights();
  return useCallback((date: string) => weightOn(log, date), [log]);
}

/**
 * What the body card needs: the weight in force, the one before it, and how
 * long ago it was set. See `weightTrend`.
 */
export function useWeightTrend(date: DateKey): WeightTrend {
  const log = useBodyWeights();
  return useMemo(() => weightTrend(log, date), [log, date]);
}

/**
 * Records, changes or clears a day's weight. `null` clears it.
 *
 * **This never wrote anything, and that was the whole of the weight feature
 * being "wrong".** It read `guard(() => body.setBodyWeight(date, kg))`, and
 * `guard` *returns* a wrapped function rather than calling one — so every
 * weigh-in built a wrapper, dropped it on the floor, and returned. The table
 * stayed empty, which is why the card never left its "add your weight" state
 * however carefully you typed, why a weight never carried forward to the next
 * day, and why bodyweight sets kept scoring `12 × 0` after you had entered
 * one: there was nothing to score against.
 *
 * It is the only write hook in the app that had a closure between `guard` and
 * the repository function. Every other one passes the function itself, which
 * is the form that works — and `guard` caches on the function's identity, so
 * the reference is stable across renders without a `useCallback` here.
 */
export function useSetBodyWeight() {
  return guard(body.setBodyWeight);
}
