import { useMemo } from 'react';

import { guard } from '@/db/write';
import * as repo from '@/db/repositories/gym';
import { parseNumber, templateWasFollowed, topSetKg, volumeKg } from '@/lib';
import { elapsedMinutes, useWorkoutStore } from '@/stores/workout';
import { useWorkoutHistory } from './history';
import { useWorkoutTemplates } from './templates';
import type { MeasurementKind, WorkoutEntry, WorkoutSet } from '@/types';

/**
 * The workout in progress, its writes, and its arithmetic.
 *
 * Client state rather than rows, because what it holds is half-typed text —
 * see the note on `stores/workout.ts` for the trade and what it costs.
 */

export function useWorkout() {
  const templateName = useWorkoutStore((state) => state.templateName);
  const entries = useWorkoutStore((state) => state.entries);
  const startedAt = useWorkoutStore((state) => state.startedAt);
  const pausedAt = useWorkoutStore((state) => state.pausedAt);
  const pausedMs = useWorkoutStore((state) => state.pausedMs);
  return useMemo(
    () => ({ templateName, entries, startedAt, pausedAt, pausedMs }),
    [templateName, entries, startedAt, pausedAt, pausedMs],
  );
}

export function useWorkoutEntry(exerciseId: string | undefined): WorkoutEntry | undefined {
  const entries = useWorkoutStore((state) => state.entries);
  return useMemo(
    () => entries.find((entry) => entry.exerciseId === exerciseId),
    [entries, exerciseId],
  );
}

/**
 * Everything the workout screens do.
 *
 * The session actions write to the client store; `finishWorkout` is the one
 * that crosses into SQLite, turning the drafts into rows and clearing the
 * session.
 */
export function useGymActions() {
  const templates = useWorkoutTemplates();

  return useMemo(
    () => ({
      addExercise: repo.addExercise,
      updateExercise: guard(repo.updateExercise),
      archiveExercise: repo.archiveExercise,
      restoreExercise: guard(repo.restoreExercise),

      startWorkoutFromTemplate: (templateId: string) => {
        const template = templates.find((item) => item.id === templateId);
        if (!template) return;
        useWorkoutStore
          .getState()
          .startFromTemplate(templateId, template.name, template.exerciseIds);
      },
      applyTemplateToWorkout: (templateId: string) => {
        const template = templates.find((item) => item.id === templateId);
        if (!template) return;
        useWorkoutStore
          .getState()
          .applyTemplate(templateId, template.name, template.exerciseIds);
      },
      addExerciseToWorkout: (exerciseId: string) =>
        useWorkoutStore.getState().addExercise(exerciseId),
      removeExerciseFromWorkout: (exerciseId: string) =>
        useWorkoutStore.getState().removeExercise(exerciseId),
      cancelWorkout: () => useWorkoutStore.getState().cancel(),
      setWorkoutSets: (exerciseId: string, sets: WorkoutEntry['sets']) =>
        useWorkoutStore.getState().setSets(exerciseId, sets),
      setWorkoutNote: (exerciseId: string, note: string) =>
        useWorkoutStore.getState().setNote(exerciseId, note),
      toggleWorkoutDone: (exerciseId: string) =>
        useWorkoutStore.getState().toggleDone(exerciseId),
      startWorkoutTimer: () => useWorkoutStore.getState().startTimer(),
      pauseWorkout: () => useWorkoutStore.getState().pause(),
      resumeWorkout: () => useWorkoutStore.getState().resume(),
      clearWorkout: () => useWorkoutStore.getState().clear(),

      finishWorkout: (date: string) => {
        const state = useWorkoutStore.getState();
        /*
          The template only takes credit for a session that actually followed
          it.

          "Times done" is counted from the sessions carrying a template's id,
          so recording it unconditionally would make that number measure how
          often the template was *opened*. Start from Push A, delete three of
          its eight exercises and do something else — that is not Push A, and
          the count should not say it was. See `templateWasFollowed`.
        */
        const template = state.templateId
          ? templates.find((item) => item.id === state.templateId)
          : undefined;
        const followed = template
          ? templateWasFollowed(
            template.exerciseIds,
            state.entries.map((entry) => entry.exerciseId),
          )
          : false;

        repo.finishWorkout({
          date,
          templateId: followed ? state.templateId : null,
          minutes: elapsedMinutes(state),
          entries: state.entries.map((entry) => ({
            exerciseId: entry.exerciseId,
            note: entry.note,
            sets: toWorkoutSets(entry),
          })),
        });
        state.clear();
      },
    }),
    [templates],
  );
}

/** Turns half-typed draft sets into numbers, dropping incomplete rows. */
export function toWorkoutSets(entry: WorkoutEntry | undefined): WorkoutSet[] {
  if (!entry) return [];
  return entry.sets.flatMap((draft, index) => {
    const reps = parseNumber(draft.reps);
    const weight = parseNumber(draft.weightKg);
    if (reps === null) return [];
    return [{
      id: `${entry.exerciseId}-${index}`,
      createdAt: '', updatedAt: '', deletedAt: null,
      workoutExerciseId: entry.exerciseId,
      setNumber: index + 1,
      reps,
      weightKg: weight ?? 0,
    }];
  });
}

/** An exercise is finished if it was marked done, or if it carries sets. */
export function isEntryComplete(entry: WorkoutEntry): boolean {
  return entry.done || toWorkoutSets(entry).length > 0;
}

/**
 * A one-line summary of what has been logged for an exercise today.
 *
 * Takes the resolved `basis` rather than the exercise, so a custom
 * measurement option is read the same way a built-in one is. See
 * `measurementBasis`.
 */
export function summariseEntry(
  entry: WorkoutEntry,
  basis: MeasurementKind,
): string | null {
  const sets = toWorkoutSets(entry);
  if (sets.length === 0) return null;
  const reps = sets.map((set) => set.reps).join('/');
  const heaviest = topSetKg(sets);
  const weight = basis === 'bodyweight'
    ? 'bodyweight'
    : `${basis === 'bodyweight_plus' ? '+' : ''}${heaviest} kg`;
  return `${sets.length} set${sets.length === 1 ? '' : 's'} · ${reps} · ${weight}`;
}

/* ---------------------------------------------------------------- minutes */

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
export { volumeKg, topSetKg };
