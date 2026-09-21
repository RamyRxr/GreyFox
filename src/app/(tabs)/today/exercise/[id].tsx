import { ExerciseDetailPage } from '@/components';

/**
 * The set logger's route into one exercise.
 *
 * The same page the Gym tab shows, in *this* tab's stack — which is the whole
 * point. Pushing the Gym route from here switched tabs, and Back then popped
 * within Gym and left you on the Gym index rather than on the sets you were
 * logging. See `ExerciseDetailPage`.
 */
export default function TodayExerciseDetailScreen() {
  return <ExerciseDetailPage />;
}
