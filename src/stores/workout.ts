import { create } from 'zustand';

import { clearDraft, readDraft, writeDraft } from '@/db/repositories/workout-draft';
import { recoveredWorkoutDate, sessionMinutes, todayKey } from '@/lib';
import type { DateKey, DraftPart, DraftSet, WorkoutEntry } from '@/types';

/**
 * Reads a parked set back, whichever shape it was parked in.
 *
 * A set used to be `{ reps, weightKg }` and is now `{ parts: [...] }`. The
 * blob is written whole by whatever build was running, so an upgrade that
 * lands mid-session finds the old shape in the row — and the rule above
 * ("a draft that cannot be parsed is dropped") would throw away a real
 * workout over a rename.
 *
 * This is not guessing at a translation: a one-part set is *exactly* what
 * every set written before this was, so the upgrade is lossless and the
 * session comes back with the same numbers in it.
 */
function normaliseDraftSet(value: unknown): DraftSet {
  const record = (value ?? {}) as { parts?: unknown; reps?: unknown; weightKg?: unknown };

  if (Array.isArray(record.parts)) {
    const parts = record.parts.filter(isDraftPart);
    if (parts.length > 0) return { parts };
  }

  // The old shape: the set was its own only part.
  if (typeof record.reps === 'string' || typeof record.weightKg === 'string') {
    return {
      parts: [{
        reps: typeof record.reps === 'string' ? record.reps : '',
        weightKg: typeof record.weightKg === 'string' ? record.weightKg : '',
      }],
    };
  }

  return { parts: [{ reps: '', weightKg: '' }] };
}

function isDraftPart(value: unknown): value is DraftPart {
  const part = value as DraftPart | null;
  return !!part && typeof part.reps === 'string' && typeof part.weightKg === 'string';
}

/** Every entry in a parked session, with its sets normalised. */
function normaliseEntries(value: unknown): WorkoutEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const entry = (item ?? {}) as Partial<WorkoutEntry>;
    if (typeof entry.exerciseId !== 'string') return [];
    return [{
      exerciseId: entry.exerciseId,
      sets: Array.isArray(entry.sets) ? entry.sets.map(normaliseDraftSet) : [],
      note: typeof entry.note === 'string' ? entry.note : '',
      done: entry.done === true,
    }];
  });
}

/**
 * The workout in progress.
 *
 * ## Why this is client state and not rows
 *
 * What it holds is half-typed text. A draft set's part is `{ reps: '8',
 * weightKg: '77.' }` — strings, mid-keystroke — and `workout_sets` stores
 * real numbers.
 * Writing every keystroke through would mean either storing `'77.'` in a `REAL`
 * column or discarding it, and discarding it is what makes a decimal
 * impossible to type. A half-typed number is not data.
 *
 * So the session lives here, like the rest timer beside it, and becomes rows in
 * `workouts` at the moment it is finished.
 *
 * ## But it is parked, so being killed does not lose it
 *
 * It used to be memory only, and that was a real gap: you put the phone down
 * between sets, Android reclaims the app, and an hour of logging is gone. On a
 * gym floor that is not a rare edge case.
 *
 * Every change is now serialised into `workout_draft` — one row, one blob,
 * written whole and read back whole. That keeps the half-typed text *as typed*,
 * which persisting only completed sets would not: come back to the app and the
 * `77.` you were in the middle of entering is still there.
 *
 * Restoring happens once on launch, behind the same gate as migrations and the
 * seed, so nothing reads the store before it holds what it should.
 *
 * ## Why the template id is kept alongside its name
 *
 * The name is for the header while the session runs. The id is what the
 * finished row stores, so renaming a template later does not orphan the
 * sessions that used it.
 */
interface WorkoutState {
  /**
   * Whether `hydrateWorkoutDraft` has run.
   *
   * The gate in `app/_layout.tsx` waits on it, so no screen can mount
   * holding an empty session that a parked one is about to replace.
   */
  hydrated: boolean;
  /**
   * The day this session belongs to — the day it was started — or null while
   * it is empty.
   *
   * Finish records the session on this day, and once the day has passed the
   * session is settled rather than carried into the next one: see
   * `settleWorkoutDay` and `lib/workout-day.ts`. Without it, exercises picked
   * on Monday were still Tuesday's workout.
   */
  date: DateKey | null;
  /** When the session last changed, as an ISO timestamp; null while empty. */
  touchedAt: string | null;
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
  /**
   * Adds a template's exercises to a session already in progress.
   *
   * Not `startFromTemplate`, which *replaces* the day — this merges, skipping
   * anything already in it, because picking a second template is adding to
   * what you are doing rather than starting again.
   *
   * It claims the attribution only if nothing else has. A session started
   * from Push A and topped up from Arms is still a run of Push A, and
   * overwriting the id would quietly move the credit — and with it the
   * eighty-percent test, which would then be measuring the wrong template.
   */
  applyTemplate: (templateId: string, templateName: string, exerciseIds: string[]) => void;
  addExercise: (exerciseId: string) => void;
  /**
   * Takes an exercise back out of today's session.
   *
   * Sets logged against it go with it, which is the point: this is for an
   * exercise that is not going to happen — the rack is taken, the shoulder
   * is complaining — not for correcting a number.
   */
  removeExercise: (exerciseId: string) => void;
  /**
   * Throws today's session away without recording it.
   *
   * Distinct from `clear`, which is what `finishWorkout` calls *after* the
   * rows are written. Starting a workout and then not doing it is an
   * ordinary thing — the gym is full, the shoulder is complaining — and
   * without this the only ways out were to finish a session that did not
   * happen or to leave it half-open forever.
   */
  cancel: () => void;
  setSets: (exerciseId: string, sets: DraftSet[]) => void;
  setNote: (exerciseId: string, note: string) => void;
  toggleDone: (exerciseId: string) => void;
  startTimer: () => void;
  pause: () => void;
  resume: () => void;
  clear: () => void;
}

const EMPTY = {
  date: null,
  touchedAt: null,
  templateId: null,
  templateName: null,
  entries: [] as WorkoutEntry[],
  startedAt: null,
  pausedAt: null,
  pausedMs: 0,
};

type SessionChange = (state: WorkoutState) => WorkoutState | Partial<WorkoutState>;

export const useWorkoutStore = create<WorkoutState>((rawSet) => {
  /*
    Every change dates and touches the session, here rather than in each
    action, so an action added later cannot forget to.

    A session that has anything in it belongs to the day it started; one that
    is empty belongs to no day. So the first exercise picked dates it, later
    changes keep that date, and clearing it — Finish, Cancel — undates it.
  */
  const set = (change: SessionChange) =>
    rawSet((state) => {
      const next = change(state);
      if (next === state) return state;
      const merged = { ...state, ...next };
      const empty = merged.entries.length === 0 && merged.startedAt === null;
      return empty
        ? { ...next, date: null, touchedAt: null }
        : { ...next, date: state.date ?? todayKey(), touchedAt: new Date().toISOString() };
    });

  return {
    hydrated: false,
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

    applyTemplate: (templateId, templateName, exerciseIds) =>
      set((state) => ({
        templateId: state.templateId ?? templateId,
        templateName: state.templateName ?? templateName,
        entries: [
          ...state.entries,
          ...exerciseIds
            .filter((id) => !state.entries.some((entry) => entry.exerciseId === id))
            .map((exerciseId) => ({ exerciseId, sets: [], note: '', done: false })),
        ],
      })),

    addExercise: (exerciseId) =>
      set((state) =>
        state.entries.some((entry) => entry.exerciseId === exerciseId)
          ? state
          : { entries: [...state.entries, { exerciseId, sets: [], note: '', done: false }] },
      ),

    removeExercise: (exerciseId) =>
      set((state) => ({
        entries: state.entries.filter((entry) => entry.exerciseId !== exerciseId),
      })),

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

    cancel: () => set(() => EMPTY),

    clear: () => set(() => EMPTY),
  };
});

/**
 * Puts a parked session back, once, at launch.
 *
 * Called from the gate in `app/_layout.tsx` after migrations and the seed —
 * the table has to exist before it can be read, and no screen may mount
 * holding an empty session that is about to be replaced.
 *
 * **From an effect, not during render.** It used to run inside a `useMemo`,
 * on the reasoning that an effect would let the Gym tab paint once holding
 * an empty session — "you have no workout in progress" is not a thing to
 * flash at someone who does. The reasoning was right and the mechanism was
 * not: writing to an external store while React is rendering is exactly
 * what React 19 throws on, and it threw on every launch that had a parked
 * session.
 *
 * The flash is prevented by `hydrated` instead. Nothing below the gate
 * mounts until this has run, so there is no frame in which a screen can
 * show the wrong answer.
 *
 * A draft that cannot be parsed is dropped rather than repaired. It can only
 * have come from a build whose state shape differed, and guessing at how to
 * translate it would produce a session that looks real and is not.
 */
export function hydrateWorkoutDraft(): void {
  const parked = readDraft();
  if (!parked) {
    useWorkoutStore.setState({ hydrated: true });
    return;
  }

  try {
    const state = JSON.parse(parked.state) as Partial<WorkoutState>;
    useWorkoutStore.setState({
      /*
        The day comes back with the session. A draft parked by a build from
        before sessions had one is dated by its clock or by when it was last
        parked — never simply today, which would carry it into the wrong day.
      */
      date: recoveredWorkoutDate(state, parked.updatedAt, new Date()),
      touchedAt: typeof state.touchedAt === 'string' ? state.touchedAt : parked.updatedAt,
      templateId: state.templateId ?? null,
      templateName: state.templateName ?? null,
      entries: normaliseEntries(state.entries),
      startedAt: state.startedAt ?? null,
      pausedAt: state.pausedAt ?? null,
      pausedMs: state.pausedMs ?? 0,
      hydrated: true,
    });
  } catch {
    clearDraft();
    useWorkoutStore.setState({ hydrated: true });
  }
}

/**
 * Parks the session on every change.
 *
 * Subscribed at module scope, which means it is also live before the database
 * is ready — `writeDraft` swallows that, and nothing changes the session
 * before the app has rendered anyway.
 *
 * An empty session clears the row rather than storing emptiness, so a finished
 * or discarded workout leaves nothing behind for the next launch to restore.
 */
useWorkoutStore.subscribe((state) => {
  const empty = state.entries.length === 0 && state.startedAt === null;
  if (empty) {
    clearDraft();
    return;
  }
  writeDraft(JSON.stringify({
    date: state.date,
    touchedAt: state.touchedAt,
    templateId: state.templateId,
    templateName: state.templateName,
    entries: state.entries,
    startedAt: state.startedAt,
    pausedAt: state.pausedAt,
    pausedMs: state.pausedMs,
  }));
});

/**
 * Minutes trained so far, excluding time paused. See `sessionMinutes`.
 */
export function elapsedMinutes(state: {
  startedAt: string | null; pausedAt: string | null; pausedMs: number;
}): number {
  return sessionMinutes(state, new Date());
}
