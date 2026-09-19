/**
 * What the exercise form produces.
 *
 * Its own module so `useExerciseForm` and `ExerciseFormSheet` can both name
 * it without one importing the other — the hook is the thing that builds
 * these, and the sheet is only one of the surfaces that will save them.
 */
export interface ExerciseFormValues {
  name: string;
  muscleGroupId: string;
  equipment: string;
  description: string;
  links: string[];
  measurementKind: string;
}
