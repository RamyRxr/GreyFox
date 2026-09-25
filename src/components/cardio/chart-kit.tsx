import { Text, View } from 'react-native';

import { makeStyles, typography } from '@/theme';

/**
 * The shared pieces of the cardio charts: the y-axis scale, the tooltip, and
 * the width a chart may take inside a window.
 */

/** Room for the y-axis numbers, shared so captions and tables line up with the plot. */
export const Y_LABEL_WIDTH = 34;

/** Steps an axis may count in. "Nice" numbers: a reader adds 2s and 5s in their head, not 3s. */
const NICE_STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000] as const;

export interface AxisScale {
  maxValue: number;
  stepValue: number;
  noOfSections: number;
}

/**
 * A y-axis for values up to `max`, in at most `maxSections` nice steps.
 *
 * The top is rounded up to a whole step so the tallest bar never touches the
 * frame, and never down, which would clip it. An empty or all-zero series
 * still gets a one-step axis rather than a zero-height one.
 */
export function axisScale(max: number, maxSections = 5): AxisScale {
  const safe = Number.isFinite(max) && max > 0 ? max : 0;
  const stepValue = NICE_STEPS.find((step) => safe / step <= maxSections) ?? NICE_STEPS[NICE_STEPS.length - 1];
  const noOfSections = Math.max(1, Math.ceil(safe / stepValue));
  return { maxValue: noOfSections * stepValue, stepValue, noOfSections };
}

/** The label a tapped bar or a pressed point shows. Text tokens, never the series colour. */
export function ChartTooltip({ text }: { text: string }) {
  const styles = useChartStyles();
  return (
    <View style={styles.tooltip}>
      <Text style={styles.tooltipText}>{text}</Text>
    </View>
  );
}

export const useChartStyles = makeStyles((t) => ({
  tooltip: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    alignSelf: 'flex-start',
  },
  tooltipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  axisLabel: { color: t.colors.textFaint, fontSize: 11 },
  caption: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textMuted,
  },
  /** Sits a caption in line with the plot, past the y-axis labels. */
  axisCaption: { paddingLeft: Y_LABEL_WIDTH, paddingTop: 4 },
  /* A line's labels draw themselves wider than a point's spacing; see CalorieChart. */
  lineLabel: { width: 30, marginLeft: -10, textAlign: 'center' },
  table: { flexDirection: 'row', flexWrap: 'wrap', paddingLeft: Y_LABEL_WIDTH, paddingTop: 8, rowGap: 2 },
  tableCell: { width: '33%', fontVariant: ['tabular-nums'] },
  tableFigure: { fontWeight: '600', color: t.colors.text },
  wrapGap: { gap: t.spacing.md },
  chartWrap: {
    paddingVertical: t.spacing.md,
    paddingRight: t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    overflow: 'hidden',
  },
}));
