import { ReactNode, useEffect, useState } from 'react';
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
  /** Edits the category name in edit mode. */
  onChangeLabel?: (text: string) => void;
  /**
   * Cycles the unit, in edit mode, when the unit chip is tapped.
   *
   * Only nutrition passes this — hours are always hours. Given it, the edit
   * row splits into a wide target box and a narrow unit chip beside it.
   */
  onCycleUnit?: () => void;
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
  target, targetText, onChangeTarget, onChangeLabel, onCycleUnit,
}: Props) {
  const [inputValue, setInputValue] = useState(value);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  const editingTarget = !!editing && onChangeTarget !== undefined;
  /*
    Both layouts are three across, so the tight paddings apply to both. The
    flag is still needed for the parts that genuinely differ: reading shows the
    logged hours with its target beside it, editing shows the target alone.
  */
  const reading = !editing;
  const body = (
    <>
      <Animated.View
        style={[styles.labelRow, reading && styles.labelRowReading, editing && styles.labelRowEditing]}
        layout={LinearTransition.springify()}
      >
        {!editing && <Mark color={color} />}
        {editing && onChangeLabel ? (
          <TextInput
            style={[styles.label, styles.labelEditInput]}
            value={label}
            onChangeText={onChangeLabel}
            placeholder="Name"
            placeholderTextColor={colors.textFaint}
            returnKeyType="done"
            numberOfLines={1}
          />
        ) : (
          <Text style={[styles.label, reading && styles.labelReading, editing && styles.labelEditing]} numberOfLines={1}>
            {label}
          </Text>
        )}
      </Animated.View>

      {/*
        One box, not two. While editing, the only thing a cell offers is its
        target — the logged hours are already typed straight into the same
        cell in normal mode, so repeating that field here would be two inputs
        for one number and a cell too tall for three columns.
      */}
      {editingTarget ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(110)}
          style={styles.editRow}
        >
          {/*
            Two thirds target, one third unit. The target is the number being
            typed and needs the room; the unit is three characters at most and
            is chosen by tapping, not typing.
          */}
          <View style={[styles.valueBox, styles.targetBox, styles.targetBoxWide]}>
            <TextInput
              style={[styles.value, styles.valueEditingSmall]}
              value={targetText}
              onChangeText={onChangeTarget}
              placeholder="—"
              placeholderTextColor={colors.textFaint}
              keyboardType="decimal-pad"
              returnKeyType="done"
              selectTextOnFocus
              accessibilityLabel={`${label} daily target${unit ? ` in ${unit}` : ''}`}
            />
          </View>

          {onCycleUnit ? (
            <Pressable
              style={[styles.valueBox, styles.targetBox, styles.unitChip]}
              onPress={onCycleUnit}
              accessibilityRole="button"
              accessibilityLabel={`${label} unit, currently ${unit ?? 'kcal'}. Tap to change.`}
            >
              <Text style={styles.unitChipLabel} numberOfLines={1}>{unit ?? 'kcal'}</Text>
            </Pressable>
          ) : (
            <View style={[styles.valueBox, styles.targetBox, styles.unitChip]}>
              <Text style={styles.unitChipLabel}>h</Text>
            </View>
          )}
        </Animated.View>
      ) : (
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
              value={inputValue}
              onChangeText={(text) => {
                setInputValue(text);
                onChangeValue?.(text);
              }}
              placeholder="—"
              placeholderTextColor={colors.textFaint}
              keyboardType="decimal-pad"
              returnKeyType="done"
              selectTextOnFocus
              accessibilityLabel={label}
            />
          )}
          {/*
            The target rides inside the same box as the value: they are one
            reading — "three and a half of eight" — and splitting them across
            two rows turns one glance into two.
          */}
          {target ? <Text style={styles.target}>/ {target}</Text> : null}
          {unit ? <Text style={styles.unit}>{unit}</Text> : null}
        </View>
      )}
    </>
  );

  /*
    A read-only cell is a button that opens something else — until edit mode,
    where its name becomes an input and the whole cell has to stop swallowing
    taps meant for that field. So "read-only" only means "pressable" while the
    panel is being read; editing collapses both kinds of cell onto one layout.
  */
  // `layout` on the cell itself is what makes archiving one smooth: the cells
  // after it slide into the gap instead of snapping.
  if (readOnly && !editing) {
    return (
      <Animated.View layout={LinearTransition.springify()} style={styles.cellWrap}>
        <PressableScale
          style={[styles.cell, styles.cellReading]}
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
      ]}
    >
      <View style={[styles.cell, styles.cellReading]}>
        {body}
      </View>
      {editing && (
        <Pressable
          style={styles.removeButtonEdit}
          onPress={onRemove}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
        >
          <View style={styles.removeButtonCircle}>
            <Text style={styles.removeButtonEditText}>×</Text>
          </View>
        </Pressable>
      )}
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
  color,
}: {
  color?: string;
}) {
  const dotStyle = {
    opacity: 1,
  };

  // Cells with no colour of their own — nutrition — have nothing to reserve space for.
  if (!color) {
    return null;
  }

  return (
    <View style={styles.mark}>
      <View style={[styles.markLayer, dotStyle]} pointerEvents="none">
        <View style={[styles.dot, { backgroundColor: color }]} />
      </View>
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
        <PlusIcon size={14} color={colors.textMuted} />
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
      style={[styles.grid, editing ? styles.gridEditing : styles.gridReading]}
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
    // Tighter than the card's usual padding, and a tighter gap. Both were
    // spent on the cells: at three across, every point given back to the grid
    // is a point the number inside cannot use, and a nutrition figure is
    // "1200 / 2400" rather than an hours figure's "3.5 / 8".
    gap: spacing.sm,
    paddingHorizontal: 8,
    paddingBottom: 11,
  },
  /* Reading centres its rows, so short rows sit under the middle of the grid. */
  gridReading: { justifyContent: 'center' },
  /*
    Editing runs them from the left instead. A short row simply stops early and
    leaves its unused columns empty on the right, next to the Add cell — the
    two layouts do not have to agree, and this one reads as a list being worked
    through rather than a composition.
  */
  gridEditing: { justifyContent: 'flex-start' },
  /** Carries the grid sizing so the inner pressable can scale freely. */
  cellWrap: {
    // Three per row, every cell the same width whatever the row holds. No
    // `flexGrow`: growing would make the last row's cells wider than the
    // first's, which is exactly the raggedness this avoids.
    width: '31.5%',
    position: 'relative',
  },
  /**
   * Three per row while editing too.
   *
   * It fits because an editing cell carries one box, not two: the hours field
   * is not repeated here, so the cell is no taller than a reading one.
   */
  cellWrapEditing: { width: '31.5%' },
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
    // Stacked: this cell is a third of the width like every other now, and the
    // icon and the words do not share a line at that size.
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 58,
  },
  addLabel: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  labelRowReading: { gap: 5, justifyContent: 'center' },
  labelRowEditing: { justifyContent: 'center' },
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
  labelEditing: { flex: 0 },
  /*
    Fills the cell's width so the box lines up with the target field beneath it,
    but centres its text: at a third of the screen the name is usually shorter
    than the box, and left-aligned it sat off to one side of a centred column.
  */
  labelEditInput: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 2,
    color: colors.text,
    flex: 1,
    textAlign: 'center',
  },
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
    textAlign: 'center',
  },
  /*
    Reading fills the cell rather than hugging the number.

    It used to hug — a fixed 34pt box, on the reasoning that an hours figure is
    three characters and a full-width box would look like a field waiting for
    more. Nutrition broke that: "1200 / 2400 " does not fit in 34pt plus its
    suffixes, so the contents overflowed the cell entirely. A box the width of
    its cell cannot overflow it, and it centres the reading in the cell, which
    is what the hugging version was really after.
  */
  valueBoxReading: {
    marginTop: 3,
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 5,
    gap: 3,
  },
  valueBoxEditing: { alignSelf: 'center' },
  /* Takes what the target and unit leave, so the pair reads as one number. */
  valueReading: { flex: 1, minWidth: 22, textAlign: 'right' },
  unit: { ...typography.caption, fontSize: 10, color: colors.textMuted },
  /* The same box as the value, marked out as the thing being aimed at. */
  targetBox: { borderColor: colors.accent + '55' },
  /** Edit mode's two boxes: target takes two thirds, unit the last third. */
  editRow: { flexDirection: 'row', alignItems: 'stretch', gap: 4, marginTop: 4 },
  targetBoxWide: { flex: 2, marginTop: 0, paddingHorizontal: 4 },
  unitChip: {
    flex: 1,
    marginTop: 0,
    paddingHorizontal: 2,
    justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  unitChipLabel: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
    color: colors.accent,
    textAlign: 'center',
  },
  targetUnit: { ...typography.caption, fontSize: 9.5, color: colors.accent },
  /* Dimmer than the value: it is the reference, not the reading. */
  target: {
    ...typography.caption,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  removeButtonEdit: { position: 'absolute', top: -4, right: -4, zIndex: 10 },
  removeButtonCircle: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.warm, alignItems: 'center', justifyContent: 'center' },
  removeButtonEditText: { fontSize: 14, color: 'white', fontWeight: '600', marginTop: -1 },
  valueEditingSmall: { paddingVertical: 2 },
});
