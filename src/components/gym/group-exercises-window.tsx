import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import { BarbellIcon, TrashIcon } from 'phosphor-react-native';

import { BrowseSheet } from '../layout/browse-sheet';
import { useStrings } from '@/i18n';
import { colors, makeStyles } from '@/theme';
import type { Exercise, MuscleGroup } from '@/types';

interface Props {
  visible: boolean;
  /** The group being read. Null while it is closing, or once it is gone. */
  group: MuscleGroup | null;
  /** What is filed under it, in the order to list them — pinned first. */
  exercises: Exercise[];
  renderExercise: (exercise: Exercise) => ReactNode;
  onClose: () => void;
  /** Adds an exercise to this group. */
  onNew: () => void;
  /** Asks to delete the group. The caller confirms — see `DeleteGroupNotice`. */
  onDelete: () => void;
  /** Drawn over the window — the Undo bar for a delete made inside it. */
  overlay?: ReactNode;
  /** What the rows read besides the exercise — pins, history — so they redraw when it changes. */
  extraData?: unknown;
}

/**
 * One muscle group's exercises, opened from its tile in Gym settings.
 *
 * A window over the settings page, not a screen instead of it. Opening a
 * group is a step inside managing the library — you tapped a tile to see what
 * is filed under it and you want to be back on the grid a moment later. As a
 * full-screen push it replaced the page it came from, so closing it felt like
 * navigating rather than like putting something down.
 *
 * `tall` rather than `fit`, because this one is a list you search: a window
 * that resizes itself to however many exercises happen to match what you
 * have typed would move under your thumb as you type.
 */
export function GroupExercisesWindow({
  visible, group, exercises, renderExercise, onClose, onNew, onDelete, overlay, extraData,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  return (
    <BrowseSheet
      window
      size="tall"
      visible={visible}
      title={group?.name ?? t.gym.exercises}
      subtitle={t.gym.exerciseCount(exercises.length)}
      onClose={onClose}
      items={exercises}
      keyOf={(exercise) => exercise.id}
      nameText={(exercise) => exercise.name}
      searchText={(exercise) => `${exercise.name} ${exercise.equipment ?? ''}`}
      renderItem={renderExercise}
      // A group can hold well over a hundred exercises: drawn a screen at a time.
      virtualized
      extraData={extraData}
      placeholder={t.gym.searchExercises}
      emptyHint={t.gym.group.windowEmpty}
      emptyIcon={<BarbellIcon size={24} color={colors.textFaint} />}
      overlay={overlay}
      /*
        Beside the search, not under the list.

        The moment you find out the exercise you want is missing is while you
        are searching for it and not finding it — so the way to add one
        belongs level with the field you are typing in, which is where `onNew`
        puts it. Under the list it was a full-width button you had to scroll
        past every result to reach.
      */
      onNew={onNew}
      newLabel={t.gym.group.windowNew}
      headActions={
        <Pressable
          style={styles.delete}
          onPress={onDelete}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t.gym.deleteGroup(group?.name)}
        >
          <TrashIcon size={16} color={colors.warm} />
        </Pressable>
      }
    />
  );
}

const useStyles = makeStyles((t) => ({
  delete: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.warm + '44',
  },
}));
