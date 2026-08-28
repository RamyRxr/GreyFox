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
  /**
   * The daily target for this category, if it has one.
   *
   * Shown beside the logged value as `3.5 / 8`, so the number you typed and
   * the number you were aiming at are read together. A target parked on
   * another screen is a target nobody checks.
   */
  target?: number | null;
  /**
   * Edits the target from here, in edit mode.
   *
   * Given as text, like `value`, because a half-typed number is not a number
   * — "1." has to survive a render on its way to "1.5".
   */
  targetText?: string;
  onChangeTarget?: (text: string) => void;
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
  target, targetText, onChangeTarget,
}: Props) {
  const editingTarget = !!editing && onChangeTarget !== undefined;
  /*
    Reading is the cramped layout — three columns instead of two — so the
    tighter paddings and smaller type belong to it alone. Editing keeps the
    exact sizing it always had: it was not asked to change, and squeezing it
    for a layout it does not use is how it got broken once already.
  */
  const reading = !editing;
  const body = (
    <>
      <Animated.View
        style={[styles.labelRow, reading && styles.labelRowReading]}
        layout={LinearTransition.springify()}
      >
        <Mark color={color} editing={!!editing} label={label} onRemove={onRemove} />
        <Text style={[styles.label, reading && styles.labelReading]} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>

      <View style={[styles.valueBox, reading && styles.valueBoxReading]}>
        {readOnly ? (
          <Text
            style={[
              styles.value,
              reading && styles.valueReading,
              value === '' && { color: colors.textFaint },
            ]}
          >
            {value === '' ? '—' : value}
          </Text>
        ) : (
          <TextInput
            style={[styles.value, reading && styles.valueReading]}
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
        {/*
          The target rides inside the same box as the value rather than on its
          own line: they are one reading — "three and a half of eight" — and
          splitting them across two rows turns one glance into two.
        */}
        {!editingTarget && target ? (
          <Text style={styles.target}>/ {target}</Text>
        ) : null}
        {unit && value !== '' ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>

      {editingTarget ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(110)}
          style={styles.targetRow}
        >
          <Text style={styles.targetLabel}>TARGET</Text>
          <TextInput
            style={styles.targetInput}
            value={targetText}
            onChangeText={onChangeTarget}
            placeholder="—"
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            returnKeyType="done"
            selectTextOnFocus
            accessibilityLabel={`${label} daily target in hours`}
          />
          <Text style={styles.unit}>h</Text>
        </Animated.View>
      ) : null}

    </>
  );

  // `layout` on the cell itself is what makes archiving one smooth: the cells
  // after it slide into the gap instead of snapping.
  if (readOnly) {
    return (
      <Animated.View
        layout={LinearTransition.springify()}
        style={[styles.cellWrap, editing && styles.cellWrapEditing]}
      >
        <PressableScale
          style={[styles.cell, reading && styles.cellReading]}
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
    <Animated.View
      layout={LinearTransition.springify()}
      style={[
        styles.cellWrap,
        editing && styles.cellWrapEditing,
        styles.cell,
        reading && styles.cellReading,
      ]}
    >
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
      // Always the editing width: this cell only exists while editing.
      style={[styles.cellWrap, styles.cellWrapEditing]}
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

/**
 * The grid the cells sit in.
 *
 * Three across while reading, two while editing. Editing adds a target field
 * to every cell, and three columns cannot carry two numbers each without the
 * inputs becoming unusable — so the roomier two-up layout stays for the job
 * that needs the room.
 *
 * Reading centres its rows. Cells are a fixed third of the width and do not
 * grow, so a final row of one or two would otherwise hug the left edge and
 * leave a lopsided gap; centred, the margins match whatever the count is.
 */
export function Grid({
  children, editing,
}: {
  children: ReactNode;
  editing?: boolean;
}) {
  return (
    <Animated.View
      style={styles.grid}
      layout={LinearTransition.springify()}
    >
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
    // Centred in both layouts. Cells are a fixed width and do not grow, so a
    // final row of one or two would otherwise hug the left edge and leave the
    // remaining column as a lopsided gap.
    justifyContent: 'center',
  },
  /** Carries the grid sizing so the inner pressable can scale freely. */
  cellWrap: {
    // Three per row, every cell the same width whatever the row holds. No
    // `flexGrow`: growing would make the last row's cells wider than the
    // first's, which is exactly the raggedness this avoids.
    width: '31%',
  },
  /** Two per row while editing, for the target field. */
  cellWrapEditing: { width: '48%' },
  cell: {
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  /* At a third of the width every point of padding is one the number cannot use. */
  cellReading: { paddingHorizontal: 7 },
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
  labelRowReading: { gap: 5 },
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
  labelReading: { ...typography.caption },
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
  /*
    Reading hugs the number instead of filling the cell. An hours figure is
    three characters, and a full-width box left most of itself empty — which
    read as a field waiting for more rather than one already answered.
  */
  valueBoxReading: { marginTop: 3, alignSelf: 'flex-start', paddingHorizontal: 7 },
  valueReading: { flex: 0, width: 34 },
  unit: { ...typography.caption, color: colors.textMuted },
  targetRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    borderRadius: radius.sm,
  },
  targetLabel: { ...typography.caption, fontSize: 8.5, color: colors.accent },
  targetInput: {
    flex: 1,
    paddingVertical: 4,
    ...typography.value,
    textAlign: 'right',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  /* Dimmer than the value: it is the reference, not the reading. */
  target: {
    ...typography.caption,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
});
