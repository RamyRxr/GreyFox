import { Alert } from 'react-native';
import { useStrings } from '@/i18n';
import { makeStyles } from '@/theme';

import { Button } from '../ui/button';
import { ExerciseFormFields } from './exercise-form-fields';
import { SheetFrame } from '../layout/sheet-frame';
import { WindowFrame } from '../layout/window-frame';
import { useExerciseDraft } from '@/stores/exercise-draft';
import { useExerciseForm } from './use-exercise-form';
import type {
  DraftMedia, Exercise, MeasurementKind, MeasurementOption, MuscleGroup,
} from '@/types';

import type { ExerciseFormValues } from './exercise-form-values';

export type { ExerciseFormValues };

interface Props {
  visible: boolean;
  /** Render as a whole screen instead of a window. See `SheetFrame`. */
  inline?: boolean;
  /** Null while adding, the exercise being changed while editing. */
  exercise: Exercise | null;
  groups: MuscleGroup[];
  /** Creates a group without leaving the form, and returns its id. */
  onAddGroup: (name: string) => string;
  /** Every way a set can be measured, built-in and user-added. */
  measurementOptions: MeasurementOption[];
  /** Creates a measurement option from here, and returns its id. */
  onAddMeasurement: (
    input: { name: string; hint: string; basis: MeasurementKind },
  ) => string;
  /** Preselects the group when adding from inside one. */
  initialGroupId?: string;
  /** Media already attached. Empty while adding — see the note below. */
  media: DraftMedia[];
  onAddMedia: (kind: 'image' | 'video', uri: string) => void;
  onRemoveMedia: (id: string) => void;
  onClose: () => void;
  /**
   * The values, and any media picked before the exercise existed.
   *
   * Media attaches to an exercise **id**, and a new exercise has none until it
   * is saved — so files chosen here are held and handed over with the rest,
   * for the caller to attach once there is something to attach them to.
   */
  onSave: (values: ExerciseFormValues, media?: DraftMedia[]) => void;
}

/**
 * Add or edit an exercise. **One form for both**, so the fields sit in the
 * same places whichever you arrived by — the edit screen used to be a
 * separately written form that had drifted into a different order.
 *
 * `measurementKind` is the field that matters most and is easiest to skip
 * past. It decides whether a logged weight means the total load or only the
 * plates added to bodyweight, which decides whether weekly volume means
 * anything at all.
 *
 * **Media is live while editing and deferred while adding.** Attachments hang
 * off an exercise id, and a new exercise does not have one until it is saved;
 * rather than invent a staging area, the section explains that and the slots
 * appear on the next open.
 *
 * The caller gives this sheet a `key` that changes on every open, so each open
 * is a fresh mount and these initialisers run again — which is why there is no
 * effect resetting the fields when `visible` flips.
 */
export function ExerciseFormSheet({
  visible, inline, exercise, groups, onAddGroup, measurementOptions, onAddMeasurement,
  initialGroupId, media, onAddMedia, onRemoveMedia, onClose, onSave,
}: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.gym.form;

  /*
    A new exercise starts from whatever was parked by the last X, if anything.
    An existing one starts from itself: it *is* the draft until Save says
    otherwise. See `useExerciseDraft`.
  */
  const { draft, keep, clear } = useExerciseDraft();
  const parked = exercise ? null : draft;

  /*
    The hook takes values; it does not go looking for them. Which of these
    three sources applies is this component's decision and nobody else's —
    see `useExerciseForm` for why letting the hook reach for the draft store
    would make editing an exercise pick up an abandoned new one.
  */
  const form = useExerciseForm({
    name: exercise?.name ?? parked?.name,
    muscleGroupId:
      exercise?.muscleGroupId ?? parked?.muscleGroupId ?? initialGroupId ?? groups[0]?.id,
    equipment: exercise?.equipment ?? parked?.equipment,
    description: exercise?.description ?? parked?.description,
    measurementKind: exercise?.measurementKind ?? parked?.measurementKind,
    links: exercise?.links ?? parked?.links,
    media: parked?.media,
  });
  const save = () => {
    if (!form.valid) {
      Alert.alert(words.nameRequired, words.nameRequiredBody);
      return;
    }
    clear();
    onSave(form.values(), form.staged);
  };

  /**
   * The X: park what is here and close.
   *
   * Closing a window is not abandoning what is in it. Cancel is the button
   * that means that, and it says so — see `useExerciseDraft`.
   */
  const stash = () => {
    if (!exercise) {
      /*
        `values()` rather than the raw fields, so a link typed but not added
        is parked too — the draft and the save now agree about what "what is
        in the form" means, which they did not while each built its own
        object from the same eight variables.
      */
      keep({ ...form.values(), media: form.staged });
    }
    onClose();
  };

  /** Cancel: nothing here was meant to be kept. */
  const abandon = () => {
    clear();
    onClose();
  };

  const head = {
    title: exercise ? words.editTitle : t.gym.newExercise,
    subtitle: exercise ? exercise.name : words.newSubtitle,
    footer: (
      <>
        <Button variant="secondary" label={t.common.cancel} onPress={abandon} style={styles.action} />
        <Button
          label={exercise ? t.gym.saveChanges : t.gym.addExercise}
          onPress={save}
          style={styles.action}
        />
      </>
    ),
  };

  /*
    The panels are a component now — see `ExerciseFormFields`. What is left
    here is the frame, the two ways out of it, and the draft the X parks.
  */
  const body = (
    <ExerciseFormFields
      form={form}
      exercise={exercise}
      groups={groups}
      onAddGroup={onAddGroup}
      measurementOptions={measurementOptions}
      onAddMeasurement={onAddMeasurement}
      media={media}
      onAddMedia={onAddMedia}
      onRemoveMedia={onRemoveMedia}
    />
  );

  if (inline) {
    return (
      <SheetFrame
        visible={visible}
        inline
        title={head.title}
        subtitle={head.subtitle}
        onClose={stash}
        footer={head.footer}
      >
        {body}
      </SheetFrame>
    );
  }

  return (
    <WindowFrame
      visible={visible}
      size="full"
      title={head.title}
      subtitle={head.subtitle}
      onClose={stash}
      footer={head.footer}
    >
      {body}
    </WindowFrame>
  );
}

/**
 * One question: a labelled rule, then the surface it is asked on.
 *
 * The rule is the same chapter break the rest of the app uses, so a form
 * reached from a settings screen keeps that screen's rhythm instead of
 * becoming a column of anonymous boxes.
 */
const useStyles = makeStyles((t) => ({
  action: { flex: 1 },
}));
