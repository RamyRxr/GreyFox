import { StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from './progress-bar';
import { colors, spacing, typography } from '@/theme';

interface Props {
  name: string;
  color: string;
  /** Hours logged in the period. */
  total: number;
  /** Hours the period's goal works out to, or null if none is set. */
  goal: number | null;
  /** The largest total among the categories, so bars are comparable. */
  peak: number;
}

/**
 * One hours category in the Home totals.
 *
 * The old version was a plain list row: a name, a subtitle, a number. Three
 * numbers in a column are hard to compare, so each row now carries a bar
 * scaled against the busiest category — the shape does the comparing — and the
 * goal, when there is one, sits behind it as a tick.
 */
export function CategoryBar({ name, color, total, goal, peak }: Props) {
  const reached = goal !== null && total >= goal;

  return (
    <View style={styles.row}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={[styles.total, reached && { color: colors.gold }]}>
          {total.toFixed(1)} h
        </Text>
      </View>

      <ProgressBar progress={peak > 0 ? total / peak : 0} color={color} height={5} />

      <Text style={styles.goal}>
        {goal === null
          ? 'No goal set'
          : reached
            ? `Goal ${goal.toFixed(0)} h · reached`
            : `${(goal - total).toFixed(1)} h to goal`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    gap: 6,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { flex: 1, ...typography.row, color: colors.text },
  total: {
    ...typography.row,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  goal: { ...typography.caption, fontSize: 10, color: colors.textMuted },
});
