import { create } from 'zustand';

import type { DraftMedia } from '@/types';

/** Everything a half-written exercise consists of. */
export interface ExerciseDraft {
  name: string;
  equipment: string;
  description: string;
  muscleGroupId: string;
  measurementKind: string;
  links: string[];
  media: DraftMedia[];
}

interface State {
  /** The unfinished exercise, or null when there is nothing waiting. */
  draft: ExerciseDraft | null;
  keep: (draft: ExerciseDraft) => void;
  clear: () => void;
}

/**
 * An exercise begun and not finished.
 *
 * The new-exercise window has two ways out and they mean opposite things.
 * **Cancel** throws the work away — that is what it is for, and it says so.
 * **The X closes the window**, which is not the same statement: closing
 * something is not abandoning it, and on a form five sections long, losing the
 * lot because you wanted to check what an exercise was already called is a
 * punishment for curiosity.
 *
 * So the X parks the draft here and the next "new exercise" picks it up.
 * Cancel and a successful save both clear it.
 *
 * A store rather than screen state, for the reason the rest timer is one: the
 * window unmounts on close — the callers deliberately key it so each open is a
 * fresh mount — and anything held inside it goes with it.
 *
 * **Only for a new exercise.** Editing an existing one already has somewhere
 * to keep half-finished work: the exercise itself, which is still whatever it
 * was until Save says otherwise.
 *
 * Not persisted to SQLite. A draft is a thing you are in the middle of, and
 * surviving the app being closed is a different promise from surviving a
 * window being closed — one this does not make.
 */
export const useExerciseDraft = create<State>((set) => ({
  draft: null,
  keep: (draft) => set({ draft }),
  clear: () => set({ draft: null }),
}));
