import { ExerciseFormSheet } from './exercise-form-sheet';
import { attachAll } from './media-manager';
import {
  useAddMeasurementOption, useAddMuscleGroup, useExercise, useExerciseMedia,
  useGymActions, useMeasurementOptions, useMediaActions, useMuscleGroups,
} from '@/features/gym';

interface Props {
  visible: boolean;
  /** The exercise being edited, or `null` to create a new one. */
  exerciseId: string | null;
  /** Pre-selects a muscle group when creating. Ignored when editing. */
  initialGroupId?: string;
  onClose: () => void;
  /**
   * Hands over the id of an exercise this form has just created — the
   * workout builder pre-selects it, because creating one there means you
   * want it today. Called after its photos are attached, before `onClose`.
   */
  onCreated?: (exerciseId: string) => void;
}

/**
 * The exercise form, wired to itself.
 *
 * `ExerciseFormSheet` needs twelve props — groups, measurement kinds, media,
 * four callbacks, and the actions behind them. Every one of those comes from
 * `features/gym`, so a screen wanting the form had to import eight hooks and
 * repeat the same wiring. Three screens did, which is three places for it to
 * drift and three to update when the form grows a field.
 *
 * So the wiring lives here once, and a caller passes only what actually
 * varies: which exercise, and whether the form is open.
 *
 * ## Why a new exercise's photos wait for the save
 *
 * A photo is attached to an exercise **id**, and a new exercise does not have
 * one until it is saved. So the form holds what you pick as *staged* and this
 * host attaches it once `addExercise` has returned the id — which is also why
 * the media it is handed while creating is empty.
 *
 * ## Resetting between opens
 *
 * The sheet keeps its own draft state, so reopening it for a different
 * exercise must remount it. Callers pass a changing `key`, which is also how
 * the sheets in Settings are handled.
 *
 * ## Why editing waits for the exercise to arrive
 *
 * `useLiveQuery` is effect-based: **the first render always returns an empty
 * list**, and the rows land a render later. `ExerciseFormSheet` reads the
 * exercise in `useState` initialisers, which run exactly once — so a form
 * mounted on that first render captured `null` and opened blank, and the
 * exercise arriving afterwards changed nothing, because an initialiser does
 * not run twice. That is why Edit appeared to have no idea which exercise it
 * was editing.
 *
 * Holding the mount until the row is here is the fix, and it belongs at this
 * seam rather than inside the sheet: the sheet's one-shot initialisers are
 * right — they are what lets you type over a field without it being reset
 * from under you — and the bug was mounting it before there was anything to
 * initialise from.
 */
export function ExerciseFormHost({
  visible, exerciseId, initialGroupId, onClose, onCreated,
}: Props) {
  const exercise = useExercise(exerciseId ?? undefined);
  const groups = useMuscleGroups();
  const measurementOptions = useMeasurementOptions();
  const addGroup = useAddMuscleGroup();
  const addMeasurement = useAddMeasurementOption();
  const media = useExerciseMedia(exerciseId ?? undefined);
  const { addExercise, updateExercise } = useGymActions();
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();

  // Editing cannot begin before there is something to edit. Creating can.
  if (exerciseId !== null && !exercise) return null;

  return (
    <ExerciseFormSheet
      visible={visible}
      exercise={exerciseId ? exercise ?? null : null}
      groups={groups}
      onAddGroup={addGroup}
      measurementOptions={measurementOptions}
      onAddMeasurement={addMeasurement}
      initialGroupId={initialGroupId}
      media={exerciseId ? media : []}
      onAddMedia={(kind, uri) => {
        if (exerciseId) addExerciseMedia(exerciseId, kind, uri);
      }}
      onRemoveMedia={removeExerciseMedia}
      onClose={onClose}
      onSave={(values, staged) => {
        if (exerciseId) {
          updateExercise(exerciseId, values);
        } else {
          /*
            The id arrives here and nowhere earlier, which is the whole reason
            media picked on a new exercise is staged rather than written: a
            file is attached to an exercise, and until this line there is no
            exercise to attach it to.
          */
          const id = addExercise(values);
          attachAll(staged ?? [], (kind, uri) => addExerciseMedia(id, kind, uri));
          onCreated?.(id);
        }
        onClose();
      }}
    />
  );
}
