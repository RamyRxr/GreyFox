import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/gym';
import { parseNumber, templateWasFollowed, todayKey, topSetKg, volumeKg } from '@/lib';
import { useWeightOn } from '@/features/body';
import { elapsedMinutes, useWorkoutStore } from '@/stores/workout';
import type {
  DraftMedia, Exercise, ExerciseHistoryEntry, MeasurementKind, MeasurementOption,
  MuscleGroup, WorkoutEntry, WorkoutSession,
  WorkoutSet, WorkoutTemplate,
} from '@/types';

/**
 * The gym domain, as screens see it.
 *
 * Split across two sources, deliberately. The library, templates and finished
 * sessions are rows; the **workout in progress** is client state in
 * `stores/workout.ts`, because what it holds is half-typed text rather than
 * data. The note on that file explains the trade and what it costs.
 */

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

/* --------------------------------------------------- groups and exercises */

export function useMuscleGroups(): MuscleGroup[] {
  return useRows(repo.muscleGroupsQuery());
}

/** Every exercise, archived included — history still names the ones retired. */
function useAllExercises(): Exercise[] {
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

/* -------------------------------------------------------------- templates */

export function useWorkoutTemplates(): WorkoutTemplate[] {
  const rows = useRows(repo.templatesQuery());
  const links = useRows(repo.templateExercisesQuery());
  return useMemo(() => repo.assembleTemplates(rows, links), [rows, links]);
}

/* ----------------------------------------------- the workout in progress */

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

/* ---------------------------------------------------------------- history */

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

/* ------------------------------------------------------ measurement kinds */

export function useMeasurementOptions(): MeasurementOption[] {
  const rows = useRows(repo.measurementOptionsQuery());
  return useMemo(
    () => rows.map((row) => ({ ...row, basis: row.basis as MeasurementKind })),
    [rows],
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

/* ----------------------------------------------------------------- writes */

export function useAddMuscleGroup() {
  return repo.addMuscleGroup;
}

export function useMoveMuscleGroup() {
  return guard(repo.moveMuscleGroup);
}

export function useUpdateTemplate() {
  return guard(repo.updateTemplate);
}

export function useTemplateActions() {
  return useMemo(
    () => ({
      addTemplate: repo.addTemplate,
      renameTemplate: guard(repo.renameTemplate),
      updateTemplate: guard(repo.updateTemplate),
      deleteTemplate: guard(repo.deleteTemplate),
      restoreTemplate: guard(repo.restoreTemplate),
      addExerciseToTemplate: guard(repo.addExerciseToTemplate),
      removeExerciseFromTemplate: guard(repo.removeExerciseFromTemplate),
    }),
    [],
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

/* ------------------------------------------------------------ arithmetic */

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

export { volumeKg, topSetKg };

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
  return useMemo(() => {
    if (!exerciseId) return [];
    const out: ExerciseHistoryEntry[] = [];
    for (const session of history) {
      const entry = session.entries.find((item) => item.exerciseId === exerciseId);
      if (!entry || entry.sets.length === 0) continue;
      out.push({
        date: session.date,
        topSetKg: Math.max(...entry.sets.map((set) => set.weightKg)),
        note: entry.note || null,
        sets: entry.sets.map((set, index) => ({
          id: `${session.date}-${exerciseId}-${index}`,
          createdAt: '', updatedAt: '', deletedAt: null,
          workoutExerciseId: exerciseId,
          setNumber: index + 1,
          reps: set.reps,
          weightKg: set.weightKg,
        })),
      });
    }
    return out;
  }, [history, exerciseId]);
}

/** When each exercise was last done, and the shape of that session. */
export function useLastPerformedAll(): Record<string, LastPerformed> {
  const history = useWorkoutHistory();
  return useMemo(() => {
    const out: Record<string, LastPerformed> = {};
    // History is newest first, so the first sighting of an exercise is the most
    // recent one and anything later is older.
    for (const session of history) {
      for (const entry of session.entries) {
        if (out[entry.exerciseId] || entry.sets.length === 0) continue;
        out[entry.exerciseId] = {
          date: session.date,
          topKg: Math.max(...entry.sets.map((set) => set.weightKg)),
          reps: entry.sets[0].reps,
          sets: entry.sets.length,
        };
      }
    }
    return out;
  }, [history]);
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

/** The heaviest set ever logged, per exercise. */
export function useBestWeights(): Record<string, number> {
  const history = useWorkoutHistory();
  return useMemo(() => {
    const out: Record<string, number> = {};
    for (const session of history) {
      for (const entry of session.entries) {
        for (const set of entry.sets) {
          out[entry.exerciseId] = Math.max(out[entry.exerciseId] ?? 0, set.weightKg);
        }
      }
    }
    return out;
  }, [history]);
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
