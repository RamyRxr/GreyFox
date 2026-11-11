import type { ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { GearIcon } from 'phosphor-react-native';

import { PressableScale } from '../ui/pressable-scale';
import type { PeriodBucket, PeriodData } from '@/features/home';
import { colors, makeStyles, typography } from '@/theme';
import type { GraphView } from '@/types';

/*
  What the four sections of the Graphs tab share: how many lines a chart may
  carry, how its axis and headings are worded, and the small pieces every
  section draws the same way.
*/

/**
 * How many series one chart can carry and stay readable.
 *
 * Not a library limit — `TrendChart` draws every series it is handed, and does
 * so with the same code for the eighth as for the first. This is a legibility
 * limit and nothing else: past about eight lines a chart of one person's day
 * stops answering questions and starts needing a legend to read the legend.
 *
 * It used to be six, against a chart that in practice drew four. The old one
 * appended each goal line to the same list as the values, so switching on a
 * fifth category made a chart of ten series and the last few landed wherever
 * the library had room. Goals now belong to the series they describe, so this
 * number counts what it says it counts.
 */
export const MAX_SERIES = 8;

/**
 * The way from a chart to the switches that control it.
 *
 * A chart raises the question "why is that line missing?" exactly where it is
 * drawn, and the answer used to be three taps away in Settings with no sign
 * that it existed.
 *
 * `label` is what a screen reader says for it, whole — "Graph settings for
 * hours" — so each language can word it its own way.
 */
export function GraphSettingsButton({ label }: { label: string }) {
  const styles = useGraphStyles();

  const router = useRouter();
  return (
    <PressableScale
      style={styles.sectionSettings}
      onPress={() => router.push('/settings/graphs')}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <GearIcon size={14} color={colors.textSecondary} />
    </PressableScale>
  );
}

export interface SectionProps {
  data: PeriodData;
  view: GraphView;
  offset: number;
  onView: (view: GraphView) => void;
  onStep: (direction: -1 | 1) => void;
  onNow: () => void;
}

/**
 * Axis labels only where they fit — a month is 31 bars wide.
 *
 * Given the bars rather than the period, because Hours draws `buckets` and
 * every other section draws `timeBuckets`, and the two differ in the day view.
 */
export function axisFor(buckets: PeriodBucket[]) {
  const labels = buckets.map((bucket) => (bucket.showLabel ? bucket.label : ''));
  const dense = buckets.length > 14;
  return { labels, barWidth: dense ? 6 : 18, barSpacing: dense ? 3 : 16 };
}

/*
  How a chart is worded — "Hours per day", "Totals · 7 days", what a unit's
  chart is called — is the dictionary's: see `graphs` in `src/i18n`. Each
  of those is a whole phrase there, because French does not build them from
  the same pieces in the same order.
*/

/**
 * A chart's title, with its settings button beside it.
 *
 * It used to carry a second line saying what the chart plots. That line was
 * removed along with the other explanatory text under headings.
 */
export function ChartHeading({
  title, action,
}: {
  title: string;
  action?: ReactNode;
}) {
  const styles = useGraphStyles();

  return (
    <View style={styles.heading}>
      <View style={styles.headingRow}>
        <Text style={styles.headingTitle} numberOfLines={1}>{title}</Text>
        {action}
      </View>
    </View>
  );
}

export function LegendSwatch({ color, label }: { color: string; label: string }) {
  const styles = useGraphStyles();

  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

/**
 * Styles the sections share: a chart's heading, the settings button beside it,
 * and the look of every bar chart on the page.
 */
export const useGraphStyles = makeStyles((t) => ({
  /* A chart's own heading: a real title. */
  heading: {
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
  },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  headingTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: t.colors.text,
  },

  /* Beside the chart's own name, where the question about it is asked. */
  sectionSettings: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },

  barTooltip: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    marginBottom: 6,
  },
  barTooltipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  chart: { paddingHorizontal: 8, paddingBottom: t.spacing.sm },
  axisLabel: { color: t.colors.textFaint, fontSize: 12 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendLabel: { ...typography.caption, color: t.colors.textMuted },
  swatch: { width: 8, height: 8, borderRadius: 2 },
}));
