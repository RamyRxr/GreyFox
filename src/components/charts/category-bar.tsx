import { StyleSheet, Text, View } from 'react-native';

import { ProgressBar } from '../ui/progress-bar';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  name: string;
  color: string;
  /** Logged over the period — the sum of every day in it. */
  total: number;
  /**
   * What the period's goal works out to, or null if none is set.
   *
   * The *period's* goal, not the daily one: seven days' worth in the week
   * view, a whole month's in the month view. The caller sums it per day so
   * that a different goal on different days would still add up correctly.
   */
  goal: number | null;
  /** How many days that goal covers, so the caption can say what it is of. */
  days?: number;
  /** The largest total among the peers, so bars stay comparable without a goal. */
  peak: number;
  /** Printed after every figure — "h", "kcal", "g". */
  unit?: string;
  decimals?: number;
}

/**
 * One category or field in the Home totals.
 *
 * Each row carries a bar and, under it, what the period was aiming at and how
 * far off it is. Both numbers matter and neither replaces the other: "12 h to
 * go" is unreadable without knowing whether the goal was 14 or 140.
 *
 * **The bar fills against the goal when there is one.** It used to be scaled
 * against the busiest peer, which reads as a progress bar and is not one — a
 * category could sit at the full width of the track while the line beneath it
 * said it was half a day short. Without a goal there is nothing to progress
 * towards, so it falls back to the peer comparison and the caption says so.
 */
export function CategoryBar({
  name, color, total, goal, days, peak, unit = 'h', decimals = 1,
}: Props) {
  const styles = useStyles();

  const reached = goal !== null && goal > 0 && total >= goal;
  const progress = goal !== null && goal > 0
    ? total / goal
    : peak > 0 ? total / peak : 0;

  const show = (value: number) => format(value, decimals);

  return (
    <View style={styles.row}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={[styles.total, reached && { color: colors.gold }]}>
          {show(total)} {unit}
        </Text>
      </View>

      <ProgressBar progress={progress} color={color} height={5} />

      <Text style={styles.goal}>
        {goal === null || goal <= 0
          ? 'No goal set'
          : reached
            ? `Goal ${show(goal)} ${unit}${daysNote(days)} · reached${
              total > goal ? ` · ${show(total - goal)} ${unit} over` : ''}`
            : `Goal ${show(goal)} ${unit}${daysNote(days)} · ${show(goal - total)} ${unit} to go`}
      </Text>
    </View>
  );
}

/**
 * " (7 days)" — where the goal came from.
 *
 * A week's goal is seven daily goals added up, and a figure seven times bigger
 * than the one set in Settings needs to say why on the spot. Left off for a
 * single day, where there is nothing to explain.
 */
function daysNote(days: number | undefined): string {
  return days && days > 1 ? ` (${days} days)` : '';
}

/** Thousands separated, because a 16,800 kcal week is not "16800". */
function format(value: number, decimals: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

const useStyles = makeStyles((t) => ({
  row: {
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
    gap: 6,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { flex: 1, ...typography.row, color: t.colors.text },
  total: {
    ...typography.row,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  goal: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
}));
