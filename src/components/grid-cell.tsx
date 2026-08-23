import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MinusCircleIcon, PlusIcon } from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';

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
  const Container = readOnly ? Pressable : View;
  return (
    <Container
      style={styles.cell}
      onPress={readOnly ? onPress : undefined}
      accessibilityRole={readOnly ? 'button' : undefined}
      accessibilityLabel={readOnly ? `${label}, ${value || 'nothing logged'}` : undefined}
    >
      <View style={styles.labelRow}>
        {editing ? (
          <Pressable
            onPress={onRemove}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${label}`}
          >
            <MinusCircleIcon size={15} color="#d98fa8" weight="fill" />
          </Pressable>
        ) : color ? (
          <View style={[styles.dot, { backgroundColor: color }]} />
        ) : null}
        <Text style={styles.label} numberOfLines={1}>{label}</Text>
      </View>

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
    </Container>
  );
}

/** The dashed "Add …" cell that closes the grid. */
export function AddCell({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <Pressable style={[styles.cell, styles.addCell]} onPress={onPress} accessibilityRole="button">
      <PlusIcon size={13} color={colors.textMuted} />
      <Text style={styles.addLabel}>{label}</Text>
    </Pressable>
  );
}

/** Two-column grid container. */
export function Grid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: 11,
    paddingBottom: 11,
  },
  cell: {
    // Two per row once the 7px gap is accounted for.
    width: '48%',
    flexGrow: 1,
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
