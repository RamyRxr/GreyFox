import { useEffect, useMemo } from 'react';
import { Alert, AppState } from 'react-native';

import { guard } from '@/db/write';
import { phoneStrings, type Strings } from '@/i18n';
import * as repo from '@/db/repositories/gym';
import {
  sessionMinutes, templateWasFollowed, todayKey, workoutDayAction, type WorkoutDayAction,
} from '@/lib';
import { useWorkoutStore } from '@/stores/workout';
import { toWorkoutSets } from './entry';
import { useWorkoutTemplates } from './templates';
import type { WorkoutEntry, WorkoutTemplate } from '@/types';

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

      /** Records the session on its own day and clears it. See `recordSession`. */
      finishWorkout: () => {
        const state = useWorkoutStore.getState();
        recordSession(state, templates, new Date());
        state.clear();
      },
    }),
    [templates],
  );
}

type SessionState = ReturnType<typeof useWorkoutStore.getState>;

/**
 * Turns the session into rows: one finished workout, on the session's own day.
 *
 * Shared by Finish and by `settleWorkoutDay`, so a session saved by hand and
 * one saved because its day ended are recorded by the same rules.
 *
 * **On the day it belongs to, not the day it is saved.** Finish used to pass
 * today, so sets logged on Monday and finished on Tuesday were filed under
 * Tuesday — wrong in history, on Graphs and in the streak, with nothing to
 * say so.
 *
 * `until` is where the clock is read to: now for Finish, the last change for
 * a session settled after its day. See `sessionMinutes`.
 */
function recordSession(state: SessionState, templates: WorkoutTemplate[], until: Date): void {
  /*
    The template only takes credit for a session that actually followed it.

    "Times done" is counted from the sessions carrying a template's id, so
    recording it unconditionally would make that number measure how often the
    template was *opened*. Start from Push A, delete three of its eight
    exercises and do something else — that is not Push A, and the count should
    not say it was. See `templateWasFollowed`.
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
    date: state.date ?? todayKey(),
    templateId: followed ? state.templateId : null,
    minutes: sessionMinutes(state, until),
    entries: state.entries.map((entry) => ({
      exerciseId: entry.exerciseId,
      note: entry.note,
      sets: toWorkoutSets(entry),
    })),
  });
}

/**
 * Settles a session whose day has passed, so a new day starts with an empty
 * workout.
 *
 * Logged sets are saved as a finished workout on the session's own day,
 * timed to its last change — nothing lifted is lost or moved to another day.
 * A session with exercises picked and nothing logged is cleared: a plan that
 * did not happen. A session still in use, or from today, is left alone. The
 * rules are `workoutDayAction`'s.
 *
 * If the save fails the session is kept and the failure said: clearing it
 * anyway would lose the only copy of those sets.
 *
 * Reads the templates directly rather than through `useWorkoutTemplates`,
 * because this runs at launch, before any live query has answered — and a
 * template read as missing would take its credit away from the session.
 */
export function settleWorkoutDay(now: Date = new Date()): WorkoutDayAction {
  const state = useWorkoutStore.getState();
  if (!state.hydrated) return 'keep';

  const action = workoutDayAction({
    date: state.date,
    touchedAt: state.touchedAt,
    hasLoggedSets: state.entries.some((entry) => toWorkoutSets(entry).length > 0),
  }, now);
  if (action === 'keep') return action;

  if (action === 'bank') {
    try {
      const templates = repo.assembleTemplates(
        repo.templatesQuery().all(),
        repo.templateExercisesQuery().all(),
      );
      recordSession(state, templates, state.touchedAt ? new Date(state.touchedAt) : now);
    } catch (cause) {
      const words = failureWords();
      Alert.alert(
        words.bankFailedTitle,
        words.bankFailedBody(cause instanceof Error ? cause.message : ''),
      );
      return 'keep';
    }
  }
  state.clear();
  return action;
}

/**
 * The words for a session that could not be saved, in the app's language.
 *
 * Loaded only when they are needed: `i18n/current` reads the settings row, so
 * importing it at the top would open the database for anything that imports
 * this file — the workout-day tests included — just to have a failure message
 * ready.
 */
function failureWords(): Strings['gym']['session'] {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { currentStrings } = require('@/i18n/current') as typeof import('@/i18n/current');
    return currentStrings().gym.session;
  } catch {
    // No database to read the setting from: the phone's language, as
    // `currentStrings` itself falls back to. The message must still be said.
    return phoneStrings().gym.session;
  }
}

/**
 * Settles the session whenever the app comes back to the foreground.
 *
 * Launch is covered by the root layout, which settles straight after putting
 * the parked session back. This is for the other way a day ends: Android
 * keeps the app alive in the background overnight, and opening it the next
 * morning is a return to the foreground, not a launch.
 */
export function useWorkoutDayRollover(ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') settleWorkoutDay();
    });
    return () => subscription.remove();
  }, [ready]);
}

