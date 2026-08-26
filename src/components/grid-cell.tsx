import { ReactNode, useEffect } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { MinusCircleIcon, PlusIcon } from 'phosphor-react-native';

import { PressableScale } from './pressable-scale';
import { colors, radius, spacing, springs, typography } from '@/theme';

/** The dot and the remove button share this slot, so neither shifts the label. */
const MARK_SLOT = 15;

interface Props {
  label: string;
  /** The raw number as text. Empty string means nothing logged. */
  value: string;
  onChangeValue?: (text: string) => void;
  /** Rendered inside the field after the number — "h", "g", "kcal". */
  unit?: string;
  /** Colour dot before the label, used by hours categories. */
  color?: string;
  /** Swaps the dot for a remove button. */
  editing?: boolean;
  onRemove?: () => void;
  /**
   * Render the value as a tappable summary rather than an input.
   *
   * Nutrition uses this: its totals are the sum of the day's meals, so the
   * cell opens the meal list instead of accepting a number that would have
   * nothing behind it.
   */
  readOnly?: boolean;
  onPress?: () => void;
}

/**
 * One cell of the two-column grid on `today` — a labelled number the user
 * types directly into.
 *
 * This is the app's primary write surface, so the value is a real `TextInput`.
 * The first version rendered a `<Text>` inside a `Pressable`, which looked
 * identical and accepted nothing; the screen appeared to work and silently
 * discarded every tap.
 */
export function GridCell({
  label, value, onChangeValue, unit, color, editing, onRemove, readOnly, onPress,
}: Props) {
  const body = (
    <>
      <Animated.View style={styles.labelRow} layout={LinearTransition.springify()}>
        <Mark color={color} editing={!!editing} label={label} onRemove={onRemove} />
        <Text style={styles.label} numberOfLines={1}>{label}</Text>
      </Animated.View>

      <View style={styles.valueBox}>
        {readOnly ? (
          <Text style={[styles.value, value === '' && { color: colors.textFaint }]}>
            {value === '' ? '—' : value}
          </Text>
        ) : (
          <TextInput
            style={styles.value}
            value={value}
            onChangeText={onChangeValue}
            placeholder="—"
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            returnKeyType="done"
            selectTextOnFocus
            accessibilityLabel={label}
          />
        )}
        {unit && value !== '' ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
    </>
  );

  // `layout` on the cell itself is what makes archiving one smooth: the cells
  // after it slide into the gap instead of snapping.
  if (readOnly) {
    return (
      <Animated.View layout={LinearTransition.springify()} style={styles.cellWrap}>
        <PressableScale
          style={styles.cell}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${value || 'nothing logged'}`}
        >
          {body}
        </PressableScale>
      </Animated.View>
    );
  }

  return (
    <Animated.View layout={LinearTransition.springify()} style={[styles.cellWrap, styles.cell]}>
      {body}
    </Animated.View>
  );
}

/**
 * The colour dot and the remove button, cross-fading in one fixed-width slot.
 *
 * They used to replace each other outright, which moved the label sideways by
 * eight pixels the instant edit mode opened — every cell on the screen twitched
 * at once. Sharing a slot means nothing moves; only the mark itself changes.
 *
 * The dot also scales as it goes, so it reads as being replaced rather than
 * merely fading.
 */
function Mark({
  color, editing, label, onRemove,
}: {
  color?: string;
  editing: boolean;
  label: string;
  onRemove?: () => void;
}) {
  const progress = useSharedValue(editing ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(editing ? 1 : 0, springs.crisp);
  }, [editing, progress]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ scale: 0.6 + (1 - progress.value) * 0.4 }],
  }));

  const removeStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.6 + progress.value * 0.4 }],
  }));

  // Cells with no colour of their own — nutrition — have nothing to reserve
  // space for, so the slot appears with the remove button and goes with it.
  if (!color) {
    if (!editing) return null;
    return (
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(110)}>
        <Pressable
          onPress={onRemove}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
        >
          <MinusCircleIcon size={MARK_SLOT} color={colors.warm} weight="fill" />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <View style={styles.mark}>
      <Animated.View style={[styles.markLayer, dotStyle]} pointerEvents="none">
        <View style={[styles.dot, { backgroundColor: color }]} />
      </Animated.View>

      <Animated.View style={[styles.markLayer, removeStyle]} pointerEvents={editing ? 'auto' : 'none'}>
        <Pressable
          onPress={onRemove}
          hitSlop={12}
          disabled={!editing}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
        >
          <MinusCircleIcon size={MARK_SLOT} color={colors.warm} weight="fill" />
        </Pressable>
      </Animated.View>
    </View>
  );
}

/** The dashed "Add …" cell that closes the grid. */
export function AddCell({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <Animated.View
      // Springs in as part of the same movement that opens edit mode, and
      // leaves faster than it arrived.
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(120)}
      layout={LinearTransition.springify()}
      style={styles.cellWrap}
    >
      <PressableScale
        style={[styles.cell, styles.addCell]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <PlusIcon size={13} color={colors.textMuted} />
        <Text style={styles.addLabel}>{label}</Text>
      </PressableScale>
    </Animated.View>
  );
}

/** Two-column grid container. */
export function Grid({ children }: { children: ReactNode }) {
  return (
    <Animated.View style={styles.grid} layout={LinearTransition.springify()}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: 11,
    paddingBottom: 11,
  },
  /** Carries the grid sizing so the inner pressable can scale freely. */
  cellWrap: {
    // Two per row once the 7px gap is accounted for.
    width: '48%',
    flexGrow: 1,
  },
  cell: {
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  addCell: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 62,
  },
  addLabel: { ...typography.label, color: colors.textMuted },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mark: {
    width: MARK_SLOT,
    height: MARK_SLOT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markLayer: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  label: { ...typography.label, color: colors.textSecondary, flex: 1 },
  valueBox: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.sm,
  },
  value: {
    flex: 1,
    paddingVertical: 4,
    ...typography.value,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...typography.caption, color: colors.textMuted },
});
