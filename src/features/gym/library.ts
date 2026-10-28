import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/gym';
import { useStrings } from '@/i18n';
import { builtInName, withBuiltInNames } from '@/i18n/built-in';
import type {
  DraftMedia, Exercise, MeasurementKind, MeasurementOption, MuscleGroup,
} from '@/types';

/**
 * The exercise library: groups, exercises, how a set is measured, and media.
 *
 * Split out of one 630-line `features/gym` that also held templates, the
 * session in progress and every reading of history — ten labelled sections
 * and the highest churn of any file in the data layer, so a change to how a
 * template is saved opened the file that decides what a thumbnail is. The
 * barrel re-exports everything, so no screen's imports moved.
 */

export function useMuscleGroups(): MuscleGroup[] {
  const rows = useRows(repo.muscleGroupsQuery());
  // A built-in group still named "Chest" reads "Pectoraux" in French; see `withBuiltInNames`.
  const { language } = useStrings();
  return useMemo(() => withBuiltInNames(language, 'muscleGroup', rows), [language, rows]);
}

/**
 * Every exercise, archived included — history still names the ones retired.
 *
 * Exported for `history` and deliberately kept out of the barrel: a screen
 * asking for "the exercises" wants `useExercises`, which hides the archived
 * ones.
 */
export function useAllExercises(): Exercise[] {
  const rows = useRows(repo.exercisesQuery());
  const links = useRows(repo.exerciseLinksQuery());
  return useMemo(() => repo.assembleExercises(rows, links), [rows, links]);
}

export function useExercises(): Exercise[] {
  const all = useAllExercises();
  return useMemo(() => all.filter((item) => !item.archivedAt), [all]);
}

export function useExercisesByGroup(groupId: string): Exercise[] {
  const all = useAllExercises();
  return useMemo(
    () => all.filter((item) => item.muscleGroupId === groupId && !item.archivedAt),
    [all, groupId],
  );
}

/**
 * Exercise counts per muscle group.
 *
 * Derived from the exercise list rather than stored alongside it — an earlier
 * version kept a separate count map, and it immediately disagreed with the
 * list it was supposed to describe.
 */
export function useExerciseCounts(): Record<string, number> {
  const groups = useMuscleGroups();
  const all = useAllExercises();
  return useMemo(() => {
    const counts: Record<string, number> = {};
    for (const group of groups) counts[group.id] = 0;
    for (const exercise of all) {
      if (exercise.archivedAt) continue;
      counts[exercise.muscleGroupId] = (counts[exercise.muscleGroupId] ?? 0) + 1;
    }
    return counts;
  }, [groups, all]);
}

export function useExercise(id: string | undefined): Exercise | undefined {
  const all = useAllExercises();
  return useMemo(() => all.find((item) => item.id === id), [all, id]);
}

/* ------------------------------------------------------ measurement kinds */

export function useMeasurementOptions(): MeasurementOption[] {
  const rows = useRows(repo.measurementOptionsQuery());
  const { language } = useStrings();
  return useMemo(
    () => rows.map((row) => ({
      ...row,
      basis: row.basis as MeasurementKind,
      // The three built-in kinds and their hints, in the app's language.
      name: builtInName(language, 'measurementName', row.name),
      hint: builtInName(language, 'measurementHint', row.hint),
    })),
    [rows, language],
  );
}

export function useAddMeasurementOption() {
  return repo.addMeasurementOption;
}

/**
 * Which of the three arithmetics an exercise's measurement follows.
 *
 * Everything that *computes* — volume, whether the weight field means added
 * load — must go through this rather than comparing `measurementKind` to a
 * basis string directly. That comparison was correct only while the three
 * built-in ids happened to equal the three bases; a custom option named
 * "Weighted vest" filed under `bodyweight_plus` would fail it silently and
 * have its added load counted as total load.
 */
export function measurementBasis(
  options: MeasurementOption[],
  measurementKind: string,
): MeasurementKind {
  return options.find((option) => option.id === measurementKind)?.basis ?? 'weight_reps';
}

/** The basis for one exercise, resolved against the current option list. */
export function useMeasurementBasis(measurementKind: string | undefined): MeasurementKind {
  const options = useMeasurementOptions();
  return useMemo(
    () => (measurementKind ? measurementBasis(options, measurementKind) : 'weight_reps'),
    [options, measurementKind],
  );
}

export function useAddMuscleGroup() {
  return repo.addMuscleGroup;
}

export function useRenameMuscleGroup() {
  return guard(repo.renameMuscleGroup);
}

export function useMoveMuscleGroup() {
  return guard(repo.moveMuscleGroup);
}

/**
 * Removes a group and archives everything in it. See `deleteMuscleGroup`.
 *
 * Guarded like every other write that returns nothing: the caller is a button
 * in a confirmation dialog, and a failure there has to say so rather than
 * closing the dialog as though it had worked.
 */
export function useDeleteMuscleGroup() {
  return guard(repo.deleteMuscleGroup);
}

/* ------------------------------------------------------------------ media */

/**
 * The first photo of every exercise, keyed by id.
 *
 * One query for the whole library rather than `useExerciseMedia` per row: a
 * list cannot call a hook per item, and media is a single small table.
 * Images only — a video's first frame is not something this can produce
 * without decoding it, and a black square is worse than the fallback mark.
 */
export function useExerciseThumbnails(): Record<string, string> {
  const rows = useRows(repo.exerciseMediaQuery());
  return useMemo(() => {
    const out: Record<string, string> = {};
    for (const [exerciseId, items] of Object.entries(repo.groupMedia(rows))) {
      const image = items.find((item) => item.kind === 'image');
      if (image) out[exerciseId] = image.uri;
    }
    return out;
  }, [rows]);
}

/** Photos and clips attached to one exercise. */
export function useExerciseMedia(exerciseId: string | undefined): DraftMedia[] {
  const rows = useRows(repo.exerciseMediaQuery());
  return useMemo(
    () => (exerciseId ? repo.groupMedia(rows)[exerciseId] ?? [] : []),
    [rows, exerciseId],
  );
}

export function useMediaActions() {
  return useMemo(
    () => ({
      addExerciseMedia: guard(repo.addExerciseMedia),
      removeExerciseMedia: guard(repo.removeExerciseMedia),
    }),
    [],
  );
}
