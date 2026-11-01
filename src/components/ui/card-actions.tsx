import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { EyeIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import { PinButton } from './pin-button';
import { useStrings } from '@/i18n';
import { colors, makeStyles } from '@/theme';

interface Props {
  /** What the card is called. Used to build the accessibility labels. */
  name: string;
  pinned: boolean;
  onTogglePin: () => void;
  /**
   * Omit to render no edit control.
   *
   * A picker uses this: while choosing what to put in today's session, pinning
   * is the only thing worth doing to a card — editing it there would be a trip
   * away from the job in hand.
   */
  onEdit?: () => void;
  /**
   * Omit to render no inspect control.
   *
   * For a card whose own tap already means something else. A template in the
   * session builder starts the day when you press it, which leaves no
   * gesture for "show me what is actually in this one" — and choosing
   * between four push days from their names alone is guesswork.
   */
  onInspect?: () => void;
  /**
   * Omit to render no destructive control at all.
   *
   * A template's exercise list uses this: reading one is not the moment to
   * offer removing it, so the control appears only once edit mode is on.
   */
  onDelete?: () => void;
  /** Overrides the trash icon — a template removes rather than deletes. */
  deleteIcon?: ReactNode;
  /** Verb for the accessibility label. Defaults to "Delete". */
  deleteVerb?: string;
}

/**
 * Pin, edit and delete, in the space beside a card's content.
 *
 * One row rather than a column. Stacked, three icons are only worth their
 * width when the content beside them is tall, and they gave every card a
 * strip of dead space the height of three buttons.
 *
 * Delete is the only control here that is coloured, and it is `warm` rather
 * than red — this is a list of your own exercises, not a destructive system
 * action, and it is undoable for five seconds afterwards.
 */
export function CardActions({
  name, pinned, onTogglePin, onInspect, onEdit, onDelete, deleteIcon,
  deleteVerb,
}: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.ui.cardActions;

  return (
    <View style={styles.actions}>
      <PinButton pinned={pinned} label={name} onPress={onTogglePin} />
      {onInspect ? (
        <Pressable
          onPress={onInspect}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={words.inspect(name)}
        >
          <EyeIcon size={16} color={colors.textSecondary} />
        </Pressable>
      ) : null}
      {onEdit ? (
        <Pressable
          onPress={onEdit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={words.edit(name)}
        >
          <PencilSimpleIcon size={16} color={colors.accent} />
        </Pressable>
      ) : null}
      {onDelete ? (
        <Pressable
          onPress={onDelete}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={words.act(deleteVerb ?? t.common.delete, name)}
        >
          {deleteIcon ?? <TrashIcon size={16} color={colors.warm} />}
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  actions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
}));
