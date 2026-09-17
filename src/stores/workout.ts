import { create } from 'zustand';

import type { DraftSet, WorkoutEntry } from '@/types';

/**
 * The workout in progress.
 *
 * ## Why this is not in SQLite
 *
 * What it holds is half-typed text. A draft set is `{ reps: '8', weightKg:
 * '77.' }` — strings, mid-keystroke — and `workout_sets` stores real numbers.
 * Writing every keystroke through would mean either storing `'77.'` in a `REAL`
 * column or discarding it, and discarding it is what makes a decimal
 * impossible to type. A half-typed number is not data.
 *
 * So the session is client state, like the rest timer beside it, and becomes
 * rows at the moment it is finished.
 *
 * **The cost, stated plainly:** if the OS kills the app mid-session, the sets
 * logged so far are gone. That is the behaviour today and this change does not
 * worsen it, but it is a real gap on a gym floor — you put the phone down
 * between sets and Android is free to reclaim it. Fixing it means persisting
 * completed sets as they are entered while the row being typed stays here,
 * which is a feature rather than a refactor.
 *
 * ## Why the template id is kept alongside its name
 *
 * The name is for the header while the session runs. The id is what the
 * finished row stores, so renaming a template later does not orphan the
 * sessions that used it.
 */
interface WorkoutState {
  templateId: string | null;
  templateName: string | null;
  entries: WorkoutEntry[];
  /** Set by the Start button and cleared on finish. */
  startedAt: string | null;
  /** Set while paused; the gap is added to `pausedMs` on resume. */
  pausedAt: string | null;
  /** Total time spent paused, so elapsed excludes it. */
  pausedMs: number;

  startFromTemplate: (templateId: string, templateName: string, exerciseIds: string[]) => void;
  addExercise: (exerciseId: string) => void;
  setSets: (exerciseId: string, sets: DraftSet[]) => void;
  setNote: (exerciseId: string, note: string) => void;
  toggleDone: (exerciseId: string) => void;
  startTimer: () => void;
  pause: () => void;
  resume: () => void;
  clear: () => void;
}

const EMPTY = {
  templateId: null,
  templateName: null,
  entries: [] as WorkoutEntry[],
  startedAt: null,
  pausedAt: null,
  pausedMs: 0,
};

export const useWorkoutStore = create<WorkoutState>((set) => ({
  /*
    Today starts empty, always.

    It used to open pre-filled with Push Day, which made the seed look tidy and
    made the app wrong: a workout is something you decide on, and the screen
    that decides it could never be reached because there was already a session
    in progress.
  */
  ...EMPTY,

  startFromTemplate: (templateId, templateName, exerciseIds) =>
    set((state) => ({
      templateId,
      templateName,
      // The running timer survives switching template — you have already been
      // training, and resetting the clock would throw that time away.
      startedAt: state.startedAt,
      pausedAt: state.pausedAt,
      pausedMs: state.pausedMs,
      entries: exerciseIds.map((exerciseId) => ({
        exerciseId, sets: [], note: '', done: false,
      })),
    })),

  addExercise: (exerciseId) =>
    set((state) =>
      state.entries.some((entry) => entry.exerciseId === exerciseId)
        ? state
        : { entries: [...state.entries, { exerciseId, sets: [], note: '', done: false }] },
    ),

  setSets: (exerciseId, sets) =>
    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.exerciseId === exerciseId ? { ...entry, sets } : entry,
      ),
    })),

  setNote: (exerciseId, note) =>
    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.exerciseId === exerciseId ? { ...entry, note } : entry,
      ),
    })),

  toggleDone: (exerciseId) =>
    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.exerciseId === exerciseId ? { ...entry, done: !entry.done } : entry,
      ),
    })),

  startTimer: () =>
    set((state) =>
      state.startedAt
        ? state
        : { startedAt: new Date().toISOString(), pausedAt: null, pausedMs: 0 },
    ),

  pause: () =>
    set((state) =>
      !state.startedAt || state.pausedAt
        ? state
        : { pausedAt: new Date().toISOString() },
    ),

  /** Banks the paused gap so elapsed time never counts it. */
  resume: () =>
    set((state) =>
      state.pausedAt
        ? {
            pausedAt: null,
            pausedMs: state.pausedMs + (Date.now() - new Date(state.pausedAt).getTime()),
          }
        : state,
    ),

  clear: () => set(EMPTY),
}));

/**
 * Minutes trained, excluding time paused.
 *
 * Rounded up to at least one so a session that was genuinely done does not bank
 * zero and vanish from the day, and zero when the timer was never started at
 * all — which is a session logged after the fact rather than one timed.
 */
export function elapsedMinutes(state: {
  startedAt: string | null; pausedAt: string | null; pausedMs: number;
}): number {
  if (!state.startedAt) return 0;
  const stoppedAt = state.pausedAt ? new Date(state.pausedAt).getTime() : Date.now();
  const elapsed = stoppedAt - new Date(state.startedAt).getTime() - state.pausedMs;
  return Math.max(1, Math.round(elapsed / 60000));
}
