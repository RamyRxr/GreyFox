/**
 * The gym domain, as screens see it.
 *
 * A barrel over four modules, so every existing `@/features/gym` import
 * still resolves. It was one 630-line file with ten labelled sections and
 * the highest churn of anything in the data layer — every change to
 * templates opened the file that also held media, volume and the live
 * session.
 *
 * The seam the sections already drew:
 *
 * - `library` — groups, exercises, measurement kinds, media. Rows you keep.
 * - `templates` — the days you have written down.
 * - `session` — the workout in progress, its writes, and its arithmetic.
 *   Client state, not rows; see `stores/workout.ts`.
 * - `history` — everything read back out of finished sessions, including
 *   how often a template has been run and how many minutes a day took.
 * - `entry` — the pure arithmetic over a half-typed entry. Its own module
 *   because `session` and `history` both need it, and keeping it in
 *   `session` made the two import each other.
 *
 * `useAllExercises` is shared between them and deliberately not re-exported:
 * it returns archived exercises too, and a screen asking for "the exercises"
 * should get `useExercises`.
 */
export {
  useMuscleGroups, useExercises, useExercisesByGroup, useExerciseCounts, useExercise,
  useMeasurementOptions, useAddMeasurementOption, measurementBasis, useMeasurementBasis,
  useExerciseThumbnails, useExerciseMedia, useMediaActions,
  useAddMuscleGroup, useRenameMuscleGroup, useMoveMuscleGroup, useDeleteMuscleGroup,
} from './library';

export { useWorkoutTemplates, useUpdateTemplate, useTemplateActions } from './templates';

export { useWorkout, useWorkoutEntry, useGymActions } from './session';

export {
  toWorkoutSets, isEntryComplete, isDraftSetEmpty, summariseEntry,
  emptyDraftSet, emptyPart, volumeKg, topSetKg, countSets, groupSets,
} from './entry';

export {
  useWorkoutHistory, useWorkoutSession, useSessionsOn, useTemplateHistory,
  useAllGymMinutes, useGymMinutes,
  useExerciseHistory, useLastPerformedAll, useLastPerformed, useLastSessionSummary,
  useBestWeights, useBestWeight, useBestSets, useTopSetSeries, useVolumeByGroup,
  /*
    The load rule, as screens should reach it.

    Exported so nothing outside this feature has to look a measurement basis up
    for itself — four screens did, through `useExercises`, and silently scored
    an archived exercise's whole history as zero. See `useLoadResolver`.
  */
  useLoadResolver, useBasisResolver, useSessionVolume,
  type LastPerformed,
} from './history';
