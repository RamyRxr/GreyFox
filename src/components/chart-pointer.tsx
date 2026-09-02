import { StyleSheet, Text, View } from 'react-native';

import { chart, colors, radius, spacing, typography } from '@/theme';

/** One line on a chart, as the tooltip needs to describe it. */
export interface PointerSeries {
  name: string;
  color: string;
  /** Rendered after the number — "h", "g", "kcal". Empty for a bare count. */
  unit?: string;
}

/**
 * The tooltip that follows your finger across a chart.
 *
 * The web reference gets this from a `<ChartTooltip />` child. There is no
 * equivalent child slot here, so the same behaviour is configured through
 * `pointerConfig` — a strip that tracks the touch, a dot on each line it
 * crosses, and a label listing what those lines say at that point.
 *
 * **Every visible series, not just the one under your finger.** A chart of
 * four categories is asking a comparative question, and a tooltip that
 * answered for one of them would make you touch four times to get the answer.
 *
 * The goal lines are deliberately absent from the list. They are the same
 * number at every point, so repeating them at each touch is noise.
 */
export function chartPointer(
  series: PointerSeries[],
  { decimals = 0 }: { decimals?: number } = {},
) {
  return {
    pointerStripHeight: 150,
    pointerStripColor: colors.divider,
    pointerStripWidth: 1,
    pointerColor: colors.accent,
    radius: chart.markerRadius,
    // On press, not on long press: a chart you have to hold to read is a chart
    // nobody discovers is readable.
    activatePointersOnLongPress: false,
    autoAdjustPointerLabelPosition: true,
    pointerLabelWidth: 148,
    pointerLabelHeight: 34 + series.length * 20,
    pointerLabelComponent: (items: { value?: number }[]) => (
      <View style={styles.card}>
        {series.map((line, index) => {
          const value = items[index]?.value;
          if (value === undefined) return null;
          return (
            <View key={line.name} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: line.color }]} />
              <Text style={styles.name} numberOfLines={1}>{line.name}</Text>
              <Text style={styles.value}>
                {value.toFixed(decimals)}{line.unit ? ` ${line.unit}` : ''}
              </Text>
            </View>
          );
        })}
      </View>
    ),
  };
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    borderTopColor: colors.edgeHighlight,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  name: { flex: 1, ...typography.caption, fontSize: 10.5, color: colors.textMuted },
  value: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
