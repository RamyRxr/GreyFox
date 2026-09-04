import { useState, useCallback } from 'react';
import {
  Pressable, StyleSheet, Text, View, Animated, Alert,
} from 'react-native';
import { PinIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import { colors, spacing, radius, typography } from '@/theme';
import type { Exercise } from '@/types';

interface Props {
  exercise: Exercise;
  onEdit: (exerciseId: string) => void;
  onDelete: (exerciseId: string) => void;
  onPin?: (exerciseId: string) => void;
  isPinned?: boolean;
}

export function ExerciseCardActions({
  exercise, onEdit, onDelete, onPin, isPinned,
}: Props) {
  const [deleteState, setDeleteState] = useState<'normal' | 'deleted'>('normal');
  const slideAnim = useState(new Animated.Value(0))[0];
  const undoTimeoutRef = useState<NodeJS.Timeout | null>(null)[0];

  const handleDelete = useCallback(() => {
    setDeleteState('deleted');
    onDelete(exercise.id);

    // Show undo for 4 seconds
    const timeout = setTimeout(() => {
      setDeleteState('normal');
    }, 4000);

    if (undoTimeoutRef) clearTimeout(undoTimeoutRef);
  }, [exercise.id, onDelete]);

  const handleUndo = useCallback(() => {
    if (undoTimeoutRef) clearTimeout(undoTimeoutRef);
    setDeleteState('normal');
    // Undo logic would be handled by parent component
  }, []);

  const handlePin = useCallback(() => {
    if (onPin) onPin(exercise.id);
  }, [exercise.id, onPin]);

  if (deleteState === 'deleted') {
    return (
      <View style={styles.undoContainer}>
        <Text style={styles.undoText}>Exercise deleted</Text>
        <Pressable onPress={handleUndo} hitSlop={8}>
          <Text style={styles.undoButton}>Undo</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.actionsContainer}>
      <Pressable
        style={styles.actionButton}
        onPress={handlePin}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={isPinned ? 'Unpin exercise' : 'Pin exercise'}
      >
        <PinIcon
          size={18}
          color={isPinned ? colors.accent : colors.textMuted}
          weight={isPinned ? 'fill' : 'regular'}
        />
      </Pressable>

      <Pressable
        style={styles.actionButton}
        onPress={() => onEdit(exercise.id)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Edit exercise"
      >
        <PencilSimpleIcon size={18} color={colors.accent} />
      </Pressable>

      <Pressable
        style={styles.actionButton}
        onPress={handleDelete}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Delete exercise"
      >
        <TrashIcon size={18} color={colors.danger} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  actionsContainer: {
    flexDirection: 'column',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
  },
  undoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.warning + '22',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.warning,
  },
  undoText: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '600',
    flex: 1,
  },
  undoButton: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
