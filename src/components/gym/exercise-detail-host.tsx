import { ExerciseDetailSheet } from './exercise-detail-sheet';
import {
  measurementBasis, useExercise, useExerciseHistory, useExerciseMedia,
  useGymActions, useMeasurementOptions, useMediaActions, useMuscleGroups,
} from '@/features/gym';
import { usePinnedIds, useTogglePin } from '@/features/pins';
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
  /**
   * What deleting means on this screen. Omitted, the exercise is archived and
   * the window closes. Settings passes its own, which archives behind the
   * five-second Undo every other delete there offers.
   */
  onDelete?: () => void;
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
  visible, exerciseId, onClose, onEdit, onOpenSession, onDelete,
}: Props) {
  const exercise = useExercise(exerciseId ?? undefined);
  const groups = useMuscleGroups();
  const measurementOptions = useMeasurementOptions();
  const media = useExerciseMedia(exerciseId ?? undefined);
  const history = useExerciseHistory(exerciseId ?? undefined);
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();
  const { archiveExercise } = useGymActions();
  const togglePin = useTogglePin();
  const pinned = usePinnedIds('exercise');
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
      pinned={exerciseId ? pinned.includes(exerciseId) : false}
      onTogglePin={() => { if (exerciseId) togglePin('exercise', exerciseId); }}
      /*
        Archiving closes the sheet, because what it was showing is no longer
        in the library — leaving it open would be a page about something the
        app has just agreed to stop listing.
      */
      onDelete={onDelete ?? (() => { if (exerciseId) { archiveExercise(exerciseId); onClose(); } })}
      onAddMedia={(kind, uri) => { if (exerciseId) addExerciseMedia(exerciseId, kind, uri); }}
      onRemoveMedia={removeExerciseMedia}
      onOpenSession={onOpenSession ?? (() => {})}
    />
  );
}
