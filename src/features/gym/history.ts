import { useMemo } from 'react';

import { useRows } from '@/db/live';
import * as repo from '@/db/repositories/gym';
import { countSets, loadKg, todayKey, volumeKg } from '@/lib';
import { useWeightOn, useWeightResolver } from '@/features/body';
import { useWorkoutStore } from '@/stores/workout';
import { measurementBasis, useAllExercises, useMeasurementOptions } from './library';
import { toWorkoutSets } from './entry';
import { useWorkoutTemplates } from './templates';
import type {
  Exercise, ExerciseHistoryEntry, MeasurementKind, WorkoutSession, WorkoutTemplate,
} from '@/types';

/** Everything read back out of finished sessions. */

/**
 * When an exercise was last done, and what that session looked like.
 *
 * `topKg` is the heaviest set; `reps` × `sets` is the shape of the work. The
 * weight alone does not say whether it was one heavy single or a full session,
 * which is the difference a card has to show.
 */
export interface LastPerformed {
  date: string;
  topKg: number;
  reps: number;
  sets: number;
}

/**
 * The last assembly, and what it was built from.
 *
 * **Shared across every caller of `useWorkoutHistory`, deliberately.** Five
 * hooks call it — `useWorkoutSession`, `useTemplateHistory`,
 * `useExerciseHistory`, `useLastPerformedAll`, `useSessionsOn` — plus three
 * screens directly, and several of those mount together. A `useMemo` inside
 * the hook is per *call site*, so Today's workout screen was stitching every
 * workout ever logged back together four times over, and a set field writes
 * on every keystroke, so it was doing it while you typed. The cost is
 * invisible at twenty sessions and grows with every one you log.
 *
 * One entry is enough: the inputs only change when a table does, and when
 * one does every caller wants the new answer anyway. Keyed on identity, so
 * it can go stale only if `useRows` hands back an equal-but-different array
 * — which costs a recompute, never a wrong answer.
 */
let historyInputs: readonly unknown[] | null = null;
let historyResult: WorkoutSession[] = [];

function assembleHistoryOnce(
  rows: Parameters<typeof repo.assembleSessions>[0],
  entries: Parameters<typeof repo.assembleSessions>[1],
  sets: Parameters<typeof repo.assembleSessions>[2],
  exercises: Exercise[],
  templates: WorkoutTemplate[],
): WorkoutSession[] {
  const inputs = [rows, entries, sets, exercises, templates] as const;
  if (historyInputs && inputs.every((value, at) => value === historyInputs![at])) {
    return historyResult;
  }

  historyInputs = inputs;
  historyResult = repo.assembleSessions(
    rows,
    entries,
    sets,
    new Map(exercises.map((item) => [item.id, item.name])),
    new Map(templates.map((item) => [item.id, item.name])),
  );
  return historyResult;
}

/** Finished sessions, newest first. */
export function useWorkoutHistory(): WorkoutSession[] {
  const rows = useRows(repo.workoutsQuery());
  const entries = useRows(repo.workoutExercisesQuery());
  const sets = useRows(repo.workoutSetsQuery());
  const exercises = useAllExercises();
  const templates = useWorkoutTemplates();

  return useMemo(
    () => assembleHistoryOnce(rows, entries, sets, exercises, templates),
    [rows, entries, sets, exercises, templates],
  );
}

export function useWorkoutSession(date: string | undefined): WorkoutSession | undefined {
  const history = useWorkoutHistory();
  return useMemo(() => history.find((session) => session.date === date), [history, date]);
}

/**
 * One computation per change of its inputs, shared by every call site.
 *
 * **`useMemo` is per call site, and that is the whole problem here.** The
 * note on `assembleHistoryOnce` records it for the assembly: five hooks and
 * three screens ask for the workout history, several mount together, and each
 * `useMemo` is its own cache — so the same work was done once per caller.
 *
 * Everything derived *from* that history had the same shape. The personal
 * bests, the last-performed map, the sparkline series and the load resolver
 * each walked every session ever logged, once per component asking. Cheap at
 * twenty sessions, and it grows with every one you log.
 *
 * A single slot rather than a keyed cache, because the input is always the
 * same object: the history, which changes only when a gym table does, and
 * when it does every caller wants the new answer anyway. Comparing by
 * identity means the worst case is a recompute, never a stale answer —
 * `useLiveQuery` hands back a fresh array whenever rows change, so equal
 * content with an unchanged identity cannot happen.
 */
function onceFrom<T>(): (inputs: readonly unknown[], compute: () => T) => T {
  let lastInputs: readonly unknown[] | null = null;
  let lastResult: T;

  return (inputs, compute) => {
    const hit = lastInputs !== null
      && lastInputs.length === inputs.length
      && inputs.every((value, at) => value === lastInputs![at]);
    if (hit) return lastResult;

    lastInputs = inputs;
    lastResult = compute();
    return lastResult;
  };
}

/* ------------------------------------------------- what a set actually lifted */

/** The two fields the load rule needs. Stored rows and drafts both satisfy it. */
interface Scorable {
  reps: number;
  weightKg: number;
}

const loadResolverOnce = onceFrom<(exerciseId: string, date: string, set: Scorable) => number>();

/**
 * What one set moved, for any exercise, on the date it was done.
 *
 * **This is the fix for `12 × 0`, and it belongs here rather than on the
 * screens.** `loadKg` has always known that the stored number is not the
 * number lifted — a pull-up stores zero because there is nothing to type, a
 * weighted dip stores only the belt — but every summary below reduced over
 * `set.weightKg` raw. So the rule existed, in `lib`, where only the volume
 * arithmetic ever called it, and every figure a person actually read came out
 * of these hooks instead: the library row, the recent card, the sparkline, the
 * personal best. Fixing them one screen at a time would have left the next
 * screen to make the same mistake again.
 *
 * Two things have to be in hand at once to answer it, and this is the only
 * layer holding both: the exercise, which says *how* it is measured, and the
 * session's own date, which says what you weighed **then**. Resolving against
 * today's weight instead would rewrite last March's records every time you
 * step on the scales — see `weightOn`.
 *
 * **Exported, and screens should use it rather than looking the basis up
 * themselves.** Four of them did, through `useExercises`, which hides archived
 * exercises — so the day a pull-up variation was retired, every session it
 * ever appeared in fell back to `weight_reps` and scored itself as nothing
 * moved. This reads `useAllExercises`, because history names exercises the
 * library no longer lists.
 */
export function useLoadResolver(): (exerciseId: string, date: string, set: Scorable) => number {
  const exercises = useAllExercises();
  const options = useMeasurementOptions();
  const weightOnDate = useWeightResolver();

  return loadResolverOnce([exercises, options, weightOnDate], () => {
    const kindOf = new Map(exercises.map((item) => [item.id, item.measurementKind]));
    return (exerciseId: string, date: string, set: Scorable) => {
      const kg = loadKg(
        set,
        measurementBasis(options, kindOf.get(exerciseId) ?? ''),
        weightOnDate(date),
      );
      // One decimal: 82.4 + 0.1 is 82.50000000000001 in binary floating point,
      // and that reaches a screen as a personal best of 82.50000000000001 kg.
      return Math.round(kg * 10) / 10;
    };
  });
}

const basisResolverOnce = onceFrom<(exerciseId: string) => MeasurementKind>();

/**
 * Which arithmetic any exercise is measured by, archived ones included.
 *
 * The companion to `useLoadResolver`, for the handful of places that need the
 * *kind* rather than a number — deciding whether to say "bodyweight" at all,
 * say. Exported for the same reason: a screen doing this lookup for itself
 * reaches for `useExercises`, which hides archived exercises and answers
 * `weight_reps` for every one of them.
 */
export function useBasisResolver(): (exerciseId: string) => MeasurementKind {
  const exercises = useAllExercises();
  const options = useMeasurementOptions();

  return basisResolverOnce([exercises, options], () => {
    const kindOf = new Map(exercises.map((item) => [item.id, item.measurementKind]));
    return (exerciseId: string) => measurementBasis(options, kindOf.get(exerciseId) ?? '');
  });
}

const sessionVolumeOnce = onceFrom<(session: WorkoutSession) => number>();

/**
 * What a whole finished session moved, in kilograms.
 *
 * The same rule as `useLoadResolver`, summed — and the one every screen that
 * prints a session total should call. Three of them were computing it inline
 * as `reps × weightKg`, which is the `12 × 0` bug wearing a different hat: a
 * session of pull-ups headlined "0 kg moved" on the workout log, on the day
 * page, and on the Graphs tab.
 */
export function useSessionVolume(): (session: WorkoutSession) => number {
  const exercises = useAllExercises();
  const options = useMeasurementOptions();
  const weightOnDate = useWeightResolver();

  return sessionVolumeOnce([exercises, options, weightOnDate], () => {
    const kindOf = new Map(exercises.map((item) => [item.id, item.measurementKind]));
    return (session: WorkoutSession) => session.entries.reduce(
      (total, entry) => total + volumeKg(
        entry.sets,
        measurementBasis(options, kindOf.get(entry.exerciseId) ?? ''),
        weightOnDate(session.date),
      ),
      0,
    );
  });
}

/* -------------------------------------------------- history, per exercise */

/*
  These five were returning empty, because until now there was no history to
  read and the alternative was the invented records they used to serve. They
  are real queries now: every number below comes from a session actually
  finished, and an exercise never performed still answers "nothing yet" —
  which by then is the truth rather than a placeholder.
*/

/** Past sessions for one exercise, newest first. */
export function useExerciseHistory(exerciseId: string | undefined): ExerciseHistoryEntry[] {
  const history = useWorkoutHistory();
  const load = useLoadResolver();
  return useMemo(() => {
    if (!exerciseId) return [];
    const out: ExerciseHistoryEntry[] = [];
    for (const session of history) {
      const entry = session.entries.find((item) => item.exerciseId === exerciseId);
      if (!entry || entry.sets.length === 0) continue;
      /*
        `setNumber` comes from the row, not from the index. The index counts
        parts, so a dropped set would have been renumbered into two sets on
        the way out and the chart would have drawn it as two bars.
      */
      const partCounts = new Map<number, number>();
      out.push({
        date: session.date,
        /*
          Resolved, while the per-set rows below stay exactly as stored.

          The two are read for different jobs and must not be conflated. This
          is a *figure*, shown as the day's top set, so it has to be what was
          lifted. The rows are the log, and two callers — the set logger and
          the exercise sheet — apply the load rule to them themselves; doing
          it here as well would add the body weight twice on a `bodyweight_plus`
          exercise and quietly double every weighted dip.
        */
        topSetKg: Math.max(
          ...entry.sets.map((set) => load(exerciseId, session.date, set)),
        ),
        note: entry.note || null,
        sets: entry.sets.map((set, index) => {
          const partNumber = (partCounts.get(set.setNumber) ?? 0) + 1;
          partCounts.set(set.setNumber, partNumber);
          return {
            id: `${session.date}-${exerciseId}-${index}`,
            createdAt: '', updatedAt: '', deletedAt: null,
            workoutExerciseId: exerciseId,
            setNumber: set.setNumber,
            partNumber,
            reps: set.reps,
            weightKg: set.weightKg,
          };
        }),
      });
    }
    return out;
  }, [history, exerciseId, load]);
}

const lastPerformedOnce = onceFrom<Record<string, LastPerformed>>();

/** When each exercise was last done, and the shape of that session. */
export function useLastPerformedAll(): Record<string, LastPerformed> {
  const history = useWorkoutHistory();
  const load = useLoadResolver();
  return lastPerformedOnce([history, load], () => {
    const out: Record<string, LastPerformed> = {};
    // History is newest first, so the first sighting of an exercise is the most
    // recent one and anything later is older.
    for (const session of history) {
      for (const entry of session.entries) {
        if (out[entry.exerciseId] || entry.sets.length === 0) continue;
        out[entry.exerciseId] = {
          date: session.date,
          topKg: Math.max(
            ...entry.sets.map((set) => load(entry.exerciseId, session.date, set)),
          ),
          reps: entry.sets[0].reps,
          // Sets, not rows — a dropped set is one set, however many parts.
          sets: countSets(entry.sets),
        };
      }
    }
    return out;
  });
}

export function useLastPerformed(exerciseId: string | undefined): LastPerformed | undefined {
  const all = useLastPerformedAll();
  return exerciseId ? all[exerciseId] : undefined;
}

/** The "Last: 3×8 · 40 kg" line under an exercise not yet logged today. */
export function useLastSessionSummary(): Record<string, string> {
  const all = useLastPerformedAll();
  return useMemo(() => {
    const out: Record<string, string> = {};
    for (const [exerciseId, last] of Object.entries(all)) {
      out[exerciseId] = `${last.sets}×${last.reps} · ${last.topKg} kg`;
    }
    return out;
  }, [all]);
}

const bestWeightsOnce = onceFrom<Record<string, number>>();

/** The heaviest set ever logged, per exercise. */
export function useBestWeights(): Record<string, number> {
  const history = useWorkoutHistory();
  const load = useLoadResolver();
  return bestWeightsOnce([history, load], () => {
    const out: Record<string, number> = {};
    for (const session of history) {
      for (const entry of session.entries) {
        for (const set of entry.sets) {
          const kg = load(entry.exerciseId, session.date, set);
          out[entry.exerciseId] = Math.max(out[entry.exerciseId] ?? 0, kg);
        }
      }
    }
    return out;
  });
}

const bestSetsOnce = onceFrom<Record<string, { reps: number; weightKg: number }>>();

/**
 * The heaviest set ever logged, with the reps that were done at it.
 *
 * `useBestWeights` answers "how heavy" and that is half a record: 14 kg for
 * one rep and 14 kg for twelve are not the same achievement, and a library
 * row showing only the weight invites the wrong comparison. Same traversal,
 * one more field.
 *
 * **`weightKg` here is the load, not the stored number.** A bodyweight
 * exercise reported `12 × 0` everywhere this hook is read, because the row it
 * ranks over holds nothing to type. Resolved through `useLoadResolver`, a set
 * of twelve pull-ups at 82 kg ranks — and reads — as the 984 kg of work it
 * was. Ties break on whichever came first, which is the behaviour a set of
 * pure bodyweight work has always had.
 */
export function useBestSets(): Record<string, { reps: number; weightKg: number }> {
  const history = useWorkoutHistory();
  const load = useLoadResolver();
  return bestSetsOnce([history, load], () => {
    const out: Record<string, { reps: number; weightKg: number }> = {};
    for (const session of history) {
      for (const entry of session.entries) {
        for (const set of entry.sets) {
          const weightKg = load(entry.exerciseId, session.date, set);
          const best = out[entry.exerciseId];
          if (!best || weightKg > best.weightKg) {
            out[entry.exerciseId] = { reps: set.reps, weightKg };
          }
        }
      }
    }
    return out;
  });
}

const topSetSeriesOnce = onceFrom<Record<string, number[]>>();

/**
 * The top set of each of the last few sessions, per exercise, oldest first.
 *
 * What a sparkline needs: enough points to show a direction and few enough
 * that the shape is legible at fourteen pixels tall. The Gym tab drew one of
 * these from a hard-coded array — the same five numbers on every card,
 * climbing pleasantly, whatever the exercise had actually done.
 *
 * An exercise with fewer than two sessions gets an empty series rather than a
 * single point: one dot is not a trend, and drawing it as though it were is
 * the same lie the hard-coded version told, just quieter.
 */
export function useTopSetSeries(points: number = 6): Record<string, number[]> {
  const history = useWorkoutHistory();
  const load = useLoadResolver();
  return topSetSeriesOnce([history, points, load], () => {
    const out: Record<string, number[]> = {};
    // History is newest first, so build backwards and reverse at the end.
    for (const session of history) {
      for (const entry of session.entries) {
        if (entry.sets.length === 0) continue;
        const series = out[entry.exerciseId] ?? [];
        if (series.length >= points) continue;
        series.push(Math.max(
          ...entry.sets.map((set) => load(entry.exerciseId, session.date, set)),
        ));
        out[entry.exerciseId] = series;
      }
    }
    for (const [id, series] of Object.entries(out)) {
      out[id] = series.length < 2 ? [] : series.reverse();
    }
    return out;
  });
}

export function useBestWeight(exerciseId: string | undefined): number {
  const all = useBestWeights();
  return exerciseId ? all[exerciseId] ?? 0 : 0;
}

/**
 * Volume per muscle group from today's workout.
 *
 * Surfacing it on the group tiles is what turns the Gym tab from a directory
 * into something that shows which groups are being neglected. It covers today
 * only — the label says so rather than implying a week of data.
 */
export function useVolumeByGroup(): Record<string, number> {
  const entries = useWorkoutStore((state) => state.entries);
  const exercises = useAllExercises();
  const options = useMeasurementOptions();
  /*
    Today's weight, because this counts today's workout. A set of pull-ups
    moves you, and without this it moved nothing.
  */
  const bodyweight = useWeightOn(todayKey());

  return useMemo(() => {
    const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    const totals: Record<string, number> = {};
    for (const entry of entries) {
      const exercise = byId.get(entry.exerciseId);
      if (!exercise) continue;
      const kg = volumeKg(
        toWorkoutSets(entry),
        measurementBasis(options, exercise.measurementKind),
        bodyweight,
      );
      if (kg <= 0) continue;
      totals[exercise.muscleGroupId] = (totals[exercise.muscleGroupId] ?? 0) + kg;
    }
    return totals;
  }, [entries, exercises, options, bodyweight]);
}

/**
 * The sessions already finished on a given day.
 *
 * Today's workout page used to go back to its empty state the moment you
 * pressed Finish, which read as the session having been thrown away rather
 * than filed. The rows were written; nothing was reading them back.
 *
 * Also what makes a second session possible: a day can hold more than one
 * workout, and the page needs to know which ones are already done before it
 * can offer to start another.
 */
export function useSessionsOn(date: string): WorkoutSession[] {
  const history = useWorkoutHistory();
  return useMemo(
    () => history.filter((session) => session.date === date),
    [history, date],
  );
}

/**
 * Every day's minutes trained.
 *
 * Summed from the sessions themselves rather than kept as a separate map. The
 * in-memory version banked it alongside the history and the two could drift;
 * two sessions in one day now sum because they are two rows.
 */
export function useAllGymMinutes(): Record<string, number> {
  const history = useWorkoutHistory();
  return useMemo(() => {
    const out: Record<string, number> = {};
    for (const session of history) {
      out[session.date] = (out[session.date] ?? 0) + session.minutes;
    }
    return out;
  }, [history]);
}

export function useGymMinutes(date: string): number {
  return useAllGymMinutes()[date] ?? 0;
}

/*
  Re-exported so a screen reading a session's arithmetic imports it from the
  same place as the rest of that arithmetic, rather than knowing that two of
  the functions happen to be pure enough to live in `lib`.
*/

/**
 * What history says about one template: how often it has been run, and how
 * long it actually takes rather than how long it was planned to.
 *
 * **Matched by name, and that now survives a rename.** A session stores its
 * `template_id` and the name is resolved from it, so renaming "Push Day" keeps
 * its twelve past sessions attached. The in-memory version stored the name on
 * the session, which orphaned them and restarted the count at one.
 *
 * `avgMinutes` is null until the template has actually been done — averaging
 * an empty list gives NaN, and a stat tile reading "NaN min" is worse than one
 * reading "—".
 */
export function useTemplateHistory(templateName: string | undefined): {
  times: number;
  avgMinutes: number | null;
} {
  const history = useWorkoutHistory();
  return useMemo(() => {
    if (!templateName) return { times: 0, avgMinutes: null };
    const done = history.filter((session) => session.templateName === templateName);
    if (done.length === 0) return { times: 0, avgMinutes: null };
    const total = done.reduce((sum, session) => sum + session.minutes, 0);
    return { times: done.length, avgMinutes: Math.round(total / done.length) };
  }, [history, templateName]);
}
