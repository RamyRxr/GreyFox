import { ExerciseDetailSheet } from './exercise-detail-sheet';
import {
  measurementBasis, useExercise, useExerciseHistory, useExerciseMedia,
  useMeasurementOptions, useMediaActions, useMuscleGroups,
} from '@/features/gym';
import { useSettings } from '@/features/settings';

interface Props {
  visible: boolean;
  exerciseId: string | null;
  onClose: () => void;
  /** Opens the exercise form. Reading and changing are different intentions. */
  onEdit: () => void;
  /** Opens a past session from the history list. Omitted where there is
      nowhere to open one. */
  onOpenSession?: (date: string) => void;
}

/**
 * The exercise detail window, wired to itself.
 *
 * The same job `ExerciseFormHost` does for the form, for the same reason:
 * `ExerciseDetailSheet` needs the exercise, its group's name, its measurement
 * option's name *and* the arithmetic behind it, its media, its whole history
 * and the rest timer — eleven props, every one of them derivable from an id.
 *
 * A screen that wants to show an exercise should not have to import six hooks
 * and rebuild `measurementBasis` to do it. Two screens already did, and the
 * picker on Today's workout would have been the third.
 */
export function ExerciseDetailHost({
  visible, exerciseId, onClose, onEdit, onOpenSession,
}: Props) {
  const exercise = useExercise(exerciseId ?? undefined);
  const groups = useMuscleGroups();
  const measurementOptions = useMeasurementOptions();
  const media = useExerciseMedia(exerciseId ?? undefined);
  const history = useExerciseHistory(exerciseId ?? undefined);
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();
  const settings = useSettings();

  return (
    <ExerciseDetailSheet
      visible={visible}
      exercise={exercise ?? null}
      groupName={
        groups.find((group) => group.id === exercise?.muscleGroupId)?.name ?? 'Gym'
      }
      measurementName={
        measurementOptions.find((option) => option.id === exercise?.measurementKind)
          ?.name ?? 'kg'
      }
      basis={measurementBasis(measurementOptions, exercise?.measurementKind ?? '')}
      media={media}
      history={history}
      restSeconds={settings.restTimerSeconds}
      onClose={onClose}
      onEdit={onEdit}
      onAddMedia={(kind, uri) => { if (exerciseId) addExerciseMedia(exerciseId, kind, uri); }}
      onRemoveMedia={removeExerciseMedia}
      onOpenSession={onOpenSession ?? (() => {})}
    />
  );
}
