import { useState } from 'react';

import { ExerciseDetailSheet } from './exercise-detail-sheet';
import { SessionDetailSheet } from './session-detail-sheet';
import {
  measurementBasis, useExercise, useExerciseHistory, useExerciseMedia,
  useGymActions, useMeasurementOptions, useMediaActions, useMuscleGroups,
} from '@/features/gym';
import { usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings } from '@/features/settings';
import { useStrings } from '@/i18n';

interface Props {
  visible: boolean;
  exerciseId: string | null;
  onClose: () => void;
  /** Opens the exercise form. Reading and changing are different intentions. */
  onEdit: () => void;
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
 *
 * **The day a history row opens lives here too.** It used to be a prop, and
 * the Gym tab's search and the session builder never passed it — so the
 * history rows there looked like buttons and did nothing. Nothing about
 * opening a past session depends on the screen underneath, so no screen gets
 * the chance to forget it.
 */
export function ExerciseDetailHost({
  visible, exerciseId, onClose, onEdit, onDelete,
}: Props) {
  const t = useStrings();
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

  /*
    The past session being read: which exercise, and which day of it.

    The exercise is held alongside the date so a day opened on one exercise
    can never surface on the next one shown — a screen that hides this window
    without going through `close` would otherwise reopen it straight onto a
    session of something else that happened on the same date.
  */
  const [opened, setOpened] = useState<{ exerciseId: string; date: string } | null>(null);
  const sessionDate = opened !== null && opened.exerciseId === exerciseId ? opened.date : null;
  const session = history.find((entry) => entry.date === sessionDate) ?? null;
  const basis = measurementBasis(measurementOptions, exercise?.measurementKind ?? '');

  /* Closing from either window forgets the session, so the next open starts on the exercise. */
  const close = () => {
    setOpened(null);
    onClose();
  };

  return (
    <>
      <ExerciseDetailSheet
        /*
          Hidden, not stacked, while a session is open — the same hand-off
          Settings made. Two full-screen modals on top of each other is the
          arrangement Android handles worst, and Back from the session should
          land on the exercise rather than through it.
        */
        visible={visible && session === null}
        exercise={exercise ?? null}
        groupName={
          groups.find((group) => group.id === exercise?.muscleGroupId)?.name ?? t.tabs.gym
        }
        measurementName={
          measurementOptions.find((option) => option.id === exercise?.measurementKind)
            ?.name ?? 'kg'
        }
        basis={basis}
        media={media}
        history={history}
        restSeconds={settings.restTimerSeconds}
        onClose={close}
        onEdit={onEdit}
        pinned={exerciseId ? pinned.includes(exerciseId) : false}
        onTogglePin={() => { if (exerciseId) togglePin('exercise', exerciseId); }}
        /*
          Archiving closes the sheet, because what it was showing is no longer
          in the library — leaving it open would be a page about something the
          app has just agreed to stop listing.
        */
        onDelete={onDelete ?? (() => { if (exerciseId) { archiveExercise(exerciseId); close(); } })}
        onAddMedia={(kind, uri) => { if (exerciseId) addExerciseMedia(exerciseId, kind, uri); }}
        onRemoveMedia={removeExerciseMedia}
        onOpenSession={(date) => { if (exerciseId) setOpened({ exerciseId, date }); }}
      />

      <SessionDetailSheet
        visible={visible && session !== null}
        exerciseName={exercise?.name ?? t.gym.exercise}
        entry={session}
        basis={basis}
        restSeconds={settings.restTimerSeconds}
        onClose={() => setOpened(null)}
      />
    </>
  );
}
