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
 * - `history` — everything read back out of finished sessions.
 *
 * `useAllExercises` is shared between them and deliberately not re-exported:
 * it returns archived exercises too, and a screen asking for "the exercises"
 * should get `useExercises`.
 */
export {
  useMuscleGroups, useExercises, useExercisesByGroup, useExerciseCounts, useExercise,
  useMeasurementOptions, useAddMeasurementOption, measurementBasis, useMeasurementBasis,
  useExerciseThumbnails, useExerciseMedia, useMediaActions,
  useAddMuscleGroup, useMoveMuscleGroup,
} from './library';

export { useWorkoutTemplates, useTemplateHistory, useUpdateTemplate, useTemplateActions } from './templates';

export {
  useWorkout, useWorkoutEntry, useGymActions,
  toWorkoutSets, isEntryComplete, summariseEntry,
  useAllGymMinutes, useGymMinutes, volumeKg, topSetKg,
} from './session';

export {
  useWorkoutHistory, useWorkoutSession, useSessionsOn,
  useExerciseHistory, useLastPerformedAll, useLastPerformed, useLastSessionSummary,
  useBestWeights, useBestWeight, useVolumeByGroup,
  type LastPerformed,
} from './history';
