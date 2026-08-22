import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MinusCircleIcon, PlusIcon } from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  label: string;
  /** Display value. Pass null for "not logged yet", which renders an em dash. */
  value: string | null;
  /** Colour dot before the label, used by hours categories. */
  color?: string;
  /** Shows a remove button instead of the dot, for edit mode. */
  editing?: boolean;
  onRemove?: () => void;
  onPress?: () => void;
}

/**
 * One cell of the two-column grid on `today` — a labelled number the user
 * taps to edit. The value sits in its own inset box so it reads as a field
 * rather than as text.
 */
export function GridCell({ label, value, color, editing, onRemove, onPress }: Props) {
  return (
    <Pressable style={styles.cell} onPress={onPress} accessibilityRole="button">
      <View style={styles.labelRow}>
        {editing ? (
          <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={`Remove ${label}`}>
            <MinusCircleIcon size={15} color={colors.textSecondary} weight="fill" />
          </Pressable>
        ) : color ? (
          <View style={[styles.dot, { backgroundColor: color }]} />
        ) : null}
        <Text style={styles.label} numberOfLines={1}>{label}</Text>
      </View>
      <View style={styles.valueBox}>
        <Text style={styles.value}>{value ?? '—'}</Text>
      </View>
    </Pressable>
  );
}

/** The dashed "Add category" cell that closes the grid. */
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
    // Two per row, accounting for the 7px gap between them.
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
    minHeight: 54,
  },
  addLabel: { ...typography.label, color: colors.textMuted },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  label: { ...typography.label, color: colors.textSecondary, flex: 1 },
  valueBox: {
    marginTop: 4,
    paddingVertical: 3,
    paddingHorizontal: 9,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.sm,
  },
  value: {
    ...typography.value,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
