import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { ArrowUUpLeftIcon } from 'phosphor-react-native';

import { colors, layout, radius, spacing, typography } from '@/theme';

/** How long the undo stays offered. Long enough to notice, short enough to go. */
const LINGER_MS = 5000;

interface Props {
  /** What was just done — "Chicken breast deleted". Null hides the bar. */
  message: string | null;
  onUndo: () => void;
  /** Called when the window closes, whether by timeout or by undoing. */
  onDismiss: () => void;
}

/**
 * "Deleted. Undo?" — instead of "Are you sure?".
 *
 * A confirm dialog taxes every deliberate delete to catch the rare accidental
 * one, and it asks the question at the worst moment: before you have seen what
 * happens. This does the delete immediately and keeps the way back open for
 * five seconds, which costs nothing until it is needed.
 *
 * It floats above the tab bar rather than sitting in the page, so it does not
 * push the list it is talking about, and it is rendered outside `Screen` so it
 * cannot scroll away from the thing that just vanished.
 */
export function UndoBar({ message, onUndo, onDismiss }: Props) {
  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(onDismiss, LINGER_MS);
    return () => clearTimeout(timer);
    // Re-armed per message: deleting a second thing restarts the window rather
    // than inheriting what was left of the first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  if (message === null) return null;

  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(120)}
      style={styles.wrap}
      pointerEvents="box-none"
    >
      <View style={styles.bar}>
        <Text style={styles.message} numberOfLines={1}>{message}</Text>
        <Pressable
          onPress={onUndo}
          hitSlop={10}
          style={styles.undo}
          accessibilityRole="button"
          accessibilityLabel={`Undo. ${message}`}
        >
          <ArrowUUpLeftIcon size={14} color={colors.accent} />
          <Text style={styles.undoLabel}>Undo</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    // Clear of the floating dock, which the whole app already reserves for.
    bottom: layout.tabBarClearance,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    borderTopColor: colors.edgeHighlight,
  },
  message: { flex: 1, ...typography.label, color: colors.text },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    // 40pt of hit area: this is a five-second window, so it has to be easy.
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.accentMuted,
  },
  undoLabel: { ...typography.label, fontWeight: '600', color: colors.accent },
});
