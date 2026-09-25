import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { G, Path, Text as SvgText } from 'react-native-svg';

import { makeStyles, typography, useTheme } from '@/theme';

/**
 * What every hand-drawn chart shares with the Graphs chart: its measurements,
 * its y axis, and the card a reading opens in.
 *
 * Shared rather than copied. The cardio activity chart promises to read as
 * the same family as Graphs, and a copy keeps that promise only until the
 * next time Graphs changes.
 */

/** Width of the left gutter the y-axis labels sit in. */
export const AXIS_W = 34;
/** Air on the right, so the last dot or bar is not cut by the edge. */
export const PAD_RIGHT = 8;
/** Air above the tallest point, so it is not clipped by the top rule. */
export const PAD_TOP = 12;
/** Height of the strip under the plot that carries the x-axis labels. */
export const LABEL_H = 20;

/** Axis figures carry no unit — it is named once, in the section heading. */
function formatTick(value: number): string {
  if (value >= 1000) return `${Math.round(value / 100) / 10}k`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

interface YAxisProps {
  /** The value of each rule, top first. The last is the baseline, at zero. */
  ticks: readonly number[];
  /** A value's height on the plot. */
  yAt: (value: number) => number;
  /** The whole chart's width, gutter included. */
  width: number;
}

/**
 * The horizontal rules, the number each stands for, and the y axis itself —
 * inside an `Svg`, drawn before anything that should sit on top of them.
 *
 * The vertical rule is deliberate: without it the numbers in the gutter float
 * beside the plot rather than measuring it.
 */
export function YAxis({ ticks, yAt, width }: YAxisProps) {
  // Read here, not only by the parent, so the rules repaint when the mode does.
  const t = useTheme();
  return (
    <G>
      {ticks.map((tick, index) => {
        const y = yAt(tick);
        const isBase = index === ticks.length - 1;
        return (
          <Path
            key={`grid-${tick}`}
            d={`M ${AXIS_W} ${y} L ${width - PAD_RIGHT} ${y}`}
            stroke={isBase ? t.colors.divider : t.chart.grid}
            strokeWidth={1}
            opacity={isBase ? 1 : 0.6}
          />
        );
      })}
      {ticks.map((tick) => (
        <SvgText
          key={`tick-${tick}`}
          x={AXIS_W - 7}
          y={yAt(tick) + 3.5}
          fill={t.colors.textFaint}
          fontSize={12}
          textAnchor="end"
        >
          {formatTick(tick)}
        </SvgText>
      ))}
      <Path
        d={`M ${AXIS_W} ${PAD_TOP - 5} L ${AXIS_W} ${yAt(0)}`}
        stroke={t.colors.divider}
        strokeWidth={1}
      />
    </G>
  );
}

interface ChartReadingProps {
  /** What the reading is of — a day, a month. */
  title: string;
  /** Where on the chart it points, in the chart's own coordinates. */
  x: number;
  chartWidth: number;
  /** The card's own width. */
  width: number;
  children: ReactNode;
}

/**
 * The card a tapped point or bar opens: centred over it, but never past
 * either edge of the chart.
 */
export function ChartReading({ title, x, chartWidth, width, children }: ChartReadingProps) {
  const styles = useStyles();
  const left = Math.min(Math.max(x - width / 2, 0), Math.max(0, chartWidth - width));
  return (
    <View style={[styles.card, { left, width }]} pointerEvents="none">
      <Text style={styles.head}>{title}</Text>
      {children}
    </View>
  );
}

/** One line of a reading. A `color` puts the series' dot in front of it. */
export function ReadingRow({ label, value, color }: { label: string; value: string; color?: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    position: 'absolute',
    top: 0,
    gap: 3,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderTopColor: t.colors.edgeHighlight,
  },
  head: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: t.colors.textSecondary,
    textTransform: 'uppercase',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  label: { flex: 1, ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  value: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
}));
