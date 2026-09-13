import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  value: string;
  label: string;
  /** Tints the value, used to mark the primary figure in a row of tiles. */
  accent?: boolean;
}

/**
 * A single large number with a caption. Used in rows of three across the
 * stats screens and the live recording screen.
 *
 * Tabular figures matter here — several of these update in place while a
 * recording runs, and proportional digits make the number visibly jitter.
 */
export function StatTile({ value, label, accent }: Props) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.value, accent && { color: colors.accent }]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

export function StatRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    gap: 3,
  },
  value: {
    fontSize: 19,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  label: { ...typography.caption, color: colors.textMuted },
});
