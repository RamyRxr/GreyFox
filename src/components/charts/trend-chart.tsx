import { useEffect, useId, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import Svg, {
  Circle, Defs, G, LinearGradient, Path, Stop, Text as SvgText,
} from 'react-native-svg';

import { chartFocus, useChartFocus } from './chart-focus';
import { chart, colors, makeStyles, typography } from '@/theme';

/** One line on the chart. */
export interface TrendSeries {
  id: string;
  name: string;
  color: string;
  /** One value per bucket. A short array simply draws a shorter line. */
  values: number[];
  /**
   * The dashed target line, as one value per bucket.
   *
   * Per bucket rather than one flat number, because a bucket is not always the
   * same span: in the year view each bar is a month, and February's target is
   * three days smaller than March's. Where the buckets are equal — every other
   * view — the values are equal and the line comes out flat, which is what it
   * should have been all along.
   *
   * Null or absent draws nothing. Goals count toward the scale, so a target
   * above everything logged still lands on the chart instead of off the top.
   *
   * A single bucket can be null too: a day before the goal was first set had
   * no goal, and the line breaks there rather than dropping to the floor —
   * a line at zero would claim a goal of nothing, which is a different fact.
   */
  goals?: (number | null)[] | null;
}

interface Props {
  /** One per bucket. An empty string means "draw no label at this bucket". */
  labels: string[];
  /**
   * The full name of each bucket, for the tooltip.
   *
   * The axis is allowed to thin its labels out — a month cannot show 31 — but
   * the thing under your finger should always be able to say what day it is.
   */
  tooltipLabels?: string[];
  series: TrendSeries[];
  /** Printed after every number in the tooltip and legend — "h", "g". */
  unit?: string;
  decimals?: number;
  /** Height of the plotting area, excluding the axis labels under it. */
  height?: number;
}

/** Width of the left gutter the y-axis labels sit in. */
const AXIS_W = 34;
/** Air on the right, so the last dot is not cut in half by the edge. */
const PAD_RIGHT = 8;
/** Air above the tallest point, so its dot is not clipped by the top rule. */
const PAD_TOP = 12;
/** Height of the strip under the plot that carries the x-axis labels. */
const LABEL_H = 20;
/** Horizontal rules, including the baseline. */
const GRID_LINES = 5;
const TOOLTIP_W = 158;
/**
 * Half the width of a goal that stands alone.
 *
 * A goal present in one bucket with no goal either side has nothing to be
 * joined to, and a path that only moves draws nothing. A short level tick is
 * the goal still being said.
 */
const GOAL_TICK = 6;

/**
 * A multi-series line chart, drawn here rather than by a chart library.
 *
 * The library version broke in three ways that all trace back to not owning
 * the render loop. Past four series the fifth stopped being drawn where its
 * numbers said it should be. Data points went missing from lines that plainly
 * had values at those buckets. And the axes were whatever the defaults
 * produced — no vertical rule, a unit repeated down the gutter, and labels
 * that had to be trusted rather than checked.
 *
 * Each of those is now a decision this file makes out loud:
 *
 * **Every series is drawn, in order.** `series.map` is the whole mechanism.
 * There is no fixed prop per line and no special case for the first few, so
 * the fifth line runs exactly the same code as the first.
 *
 * **Every value gets a dot.** One circle per bucket per series, at the
 * coordinate the scale gives. A missing dot now means a missing value; the
 * chart has no way left to lose one.
 *
 * **Monotone cubic interpolation, not a generic "curved" flag.** An ordinary
 * spline overshoots between points: it bulges above a peak and dips below a
 * trough, inventing readings nobody logged and visibly pushing the line off
 * its own markers. The monotone variant is constrained so the curve never
 * leaves the range of the two points it joins, which is the only honest way
 * to draw a smooth line through measured data.
 *
 * Touching the plot snaps to the nearest bucket and stays there, so a value
 * can be read rather than glimpsed while a finger is down — and touching
 * anywhere else puts it away again, which is what `chart-focus` is for.
 */
export function TrendChart({
  labels, tooltipLabels, series, unit = '', decimals = 0, height = 150,
}: Props) {
  const styles = useStyles();

  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number | null>(null);

  /*
    Which bucket is open is two facts, not one: which one this chart last
    touched, and whether this chart is still the one holding a reading at all.
    The second is owned app-wide — see `chart-focus` — because closing it is
    something that happens *elsewhere*, when a finger lands on another chart or
    on the page around it.

    The two are combined here, during render, rather than by syncing one into
    the other in an effect. An effect would need a second render pass to hide a
    tooltip that should already be gone, and would flash the old reading for a
    frame on the way.
  */
  const chartId = useId();
  const focused = useChartFocus(chartId);
  const active = focused ? touched : null;

  // Nothing should outlive this chart leaving the screen.
  useEffect(() => () => chartFocus.release(chartId), [chartId]);

  const take = (index: number) => {
    chartFocus.claim(chartId);
    setTouched(index);
  };

  /*
    A gradient id unique to this chart.

    The Nutrition section renders one chart per unit, and three of those are
    single-field charts that each want a fill in their own colour. A fixed id
    made all three define `trend-fill` and all three reference it, so whichever
    definition won painted every one of them — Water came out the colour of
    Energy. `useId` gives each instance its own; the colons React puts in it are
    not legal in an SVG id, hence the strip.
  */
  const fillId = `trend-fill-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const count = labels.length;
  const plotW = Math.max(0, width - AXIS_W - PAD_RIGHT);

  /*
    The ceiling is chosen so that dividing it into four leaves round numbers in
    the gutter. Topping out at the tallest value exactly would also put that
    point on the top rule, where its dot reads as a chart border.
  */
  const peak = Math.max(
    ...series.flatMap((line) => line.values),
    ...series.flatMap((line) => (line.goals ?? []).filter((goal): goal is number => goal !== null)),
    0,
  );
  const ceiling = niceCeiling(peak, GRID_LINES - 1);

  const ticks = Array.from({ length: GRID_LINES }, (_, index) =>
    (ceiling / (GRID_LINES - 1)) * (GRID_LINES - 1 - index),
  );

  /** Bucket index to x. A single bucket sits in the middle, not at the edge. */
  const xAt = (index: number) =>
    count <= 1 ? AXIS_W + plotW / 2 : AXIS_W + (index / (count - 1)) * plotW;

  /** Value to y, with the top of the plot reserved as headroom. */
  const yAt = (value: number) => {
    const usable = height - PAD_TOP;
    const ratio = ceiling > 0 ? Math.min(Math.max(value / ceiling, 0), 1) : 0;
    return PAD_TOP + usable - ratio * usable;
  };

  const baseY = yAt(0);

  /*
    Dots thin out as the axis fills. A week has seven and they are the point of
    the chart; a month has thirty-one, where a 3pt dot at each would read as a
    dotted line rather than a line with points on it. They are never dropped
    entirely — a missing dot is the bug this chart exists to end.
  */
  const dotRadius = count > 20 ? 1.5 : count > 10 ? 2.2 : chart.markerRadius - chart.markerRingGap;

  /*
    One series fills, several do not. A filled area says "how much" at a glance
    and is the right reading when there is one thing to read; four translucent
    fills over each other is mud you cannot pick a colour out of.
  */
  const single = series.length === 1;

  const indexFor = (locationX: number) => {
    if (count <= 1) return 0;
    const ratio = (locationX - AXIS_W) / (plotW || 1);
    return Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1))));
  };

  const tooltipLeft = active === null
    ? 0
    : Math.min(Math.max(xAt(active) - TOOLTIP_W / 2, 0), Math.max(0, width - TOOLTIP_W));

  return (
    <View style={styles.wrap}>
      <View
        style={{ height: height + LABEL_H }}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
        /*
          Responder props rather than a Pressable: this has to follow a finger
          across the plot, not fire once on release. Claiming the touch on
          start means a tap reads a value without having to drag first.
        */
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => take(indexFor(event.nativeEvent.locationX))}
        onResponderMove={(event) => take(indexFor(event.nativeEvent.locationX))}
        accessibilityRole="image"
        accessibilityLabel={`Chart of ${series.map((line) => line.name).join(', ')}`}
      >
        {width > 0 ? (
          <Svg width={width} height={height + LABEL_H}>
            <Defs>
              {single ? (
                <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={series[0].color} stopOpacity={chart.fillTopOpacity} />
                  <Stop offset="1" stopColor={series[0].color} stopOpacity={chart.fillBottomOpacity} />
                </LinearGradient>
              ) : null}
            </Defs>

            {/* Horizontal rules, and the number each one stands for. */}
            {ticks.map((tick, index) => {
              const y = yAt(tick);
              const isBase = index === ticks.length - 1;
              return (
                <Path
                  key={`grid-${tick}`}
                  d={`M ${AXIS_W} ${y} L ${width - PAD_RIGHT} ${y}`}
                  stroke={isBase ? colors.divider : chart.grid}
                  strokeWidth={isBase ? 1 : 1}
                  opacity={isBase ? 1 : 0.6}
                />
              );
            })}

            {ticks.map((tick) => (
              <SvgText
                key={`tick-${tick}`}
                x={AXIS_W - 7}
                y={yAt(tick) + 3.5}
                fill={colors.textFaint}
                fontSize={12}
                textAnchor="end"
              >
                {formatTick(tick)}
              </SvgText>
            ))}

            {/*
              The y axis itself. The library drew no vertical rule at all, so
              the numbers in the gutter floated beside the plot rather than
              measuring it.
            */}
            <Path
              d={`M ${AXIS_W} ${PAD_TOP - 5} L ${AXIS_W} ${baseY}`}
              stroke={colors.divider}
              strokeWidth={1}
            />

            {/*
              Goals under the lines: a target is context, not a reading.

              Straight segments, never the curve the data gets. A goal is a
              step from one bucket's target to the next, and smoothing it would
              draw a month whose target drifted through values it never had.
            */}
            {series.map((line) => {
              const goals = line.goals;
              if (!goals || goals.length === 0) return null;
              if (goals.every((goal) => goal === null || goal <= 0)) return null;
              /*
                Joined only between neighbours that both have a goal. A null
                bucket lifts the pen, so the next goal starts a new stretch.
              */
              const has = (index: number) =>
                index >= 0 && index < goals.length && goals[index] !== null;
              const d = goals
                .flatMap((goal, index) => {
                  if (goal === null) return [];
                  const x = xAt(index);
                  const y = yAt(goal);
                  if (!has(index - 1) && !has(index + 1)) {
                    return [`M ${x - GOAL_TICK} ${y} L ${x + GOAL_TICK} ${y}`];
                  }
                  return [`${has(index - 1) ? 'L' : 'M'} ${x} ${y}`];
                })
                .join(' ');
              return (
                <Path
                  key={`goal-${line.id}`}
                  d={d}
                  stroke={line.color}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                  opacity={0.55}
                />
              );
            })}

            {/* The strip under the finger, drawn behind the lines. */}
            {active !== null ? (
              <Path
                d={`M ${xAt(active)} ${PAD_TOP - 5} L ${xAt(active)} ${baseY}`}
                stroke={colors.textMuted}
                strokeWidth={1}
              />
            ) : null}

            {series.map((line) => {
              const points = line.values.map((value, index) => ({
                x: xAt(index),
                y: yAt(value),
              }));
              if (points.length === 0) return null;
              const d = monotonePath(points);
              const first = points[0];
              const last = points[points.length - 1];
              return (
                <G key={line.id}>
                  {single ? (
                    <Path
                      d={`${d} L ${last.x} ${baseY} L ${first.x} ${baseY} Z`}
                      fill={`url(#${fillId})`}
                    />
                  ) : null}
                  <Path
                    d={d}
                    stroke={line.color}
                    strokeWidth={2}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {points.map((point, index) => (
                    <Circle
                      key={`${line.id}-${index}`}
                      cx={point.x}
                      cy={point.y}
                      r={active === index ? dotRadius + 1.6 : dotRadius}
                      fill={line.color}
                      // A ring in the page colour, so a dot reads as a point
                      // on the line rather than a hole in it.
                      stroke={colors.surface}
                      strokeWidth={chart.markerStrokeWidth - 1}
                    />
                  ))}
                </G>
              );
            })}

            {/* The x axis, under the baseline where an axis belongs. */}
            {labels.map((label, index) =>
              label ? (
                <SvgText
                  key={`label-${index}`}
                  x={xAt(index)}
                  y={height + 12}
                  fill={active === index ? colors.text : colors.textFaint}
                  fontSize={12}
                  fontWeight={active === index ? '700' : '400'}
                  textAnchor="middle"
                >
                  {label}
                </SvgText>
              ) : null,
            )}
          </Svg>
        ) : null}

        {active !== null && width > 0 ? (
          <View style={[styles.tooltip, { left: tooltipLeft }]} pointerEvents="none">
            <Text style={styles.tooltipHead}>
              {tooltipLabels?.[active] || labels[active] || `#${active + 1}`}
            </Text>
            {series.map((line) => (
              <View key={line.id} style={styles.tooltipRow}>
                <View style={[styles.dot, { backgroundColor: line.color }]} />
                <Text style={styles.tooltipName} numberOfLines={1}>{line.name}</Text>
                <Text style={styles.tooltipValue}>
                  {format(line.values[active] ?? 0, decimals)}{unit ? ` ${unit}` : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/*
        The legend doubles as a readout. At rest each line shows its average
        for the period, which is a fact worth having on screen; with a bucket
        selected it shows that bucket, so the names stay useful instead of
        being a colour key you read once.
      */}
      <View style={styles.legend}>
        {series.map((line) => {
          const shown = active !== null
            ? line.values[active] ?? 0
            : average(line.values);
          return (
            <View key={line.id} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: line.color }]} />
              <Text style={styles.legendName} numberOfLines={1}>{line.name}</Text>
              <Text style={styles.legendValue}>
                {active === null ? 'avg ' : ''}{format(shown, decimals)}{unit ? ` ${unit}` : ''}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/* ----------------------------------------------------------------- geometry */

interface Point {
  x: number;
  y: number;
}

/**
 * A smooth path that never leaves the range of its own points.
 *
 * Fritsch–Carlson: take the average slope at each point, then clamp the
 * tangents so no segment can overshoot. It is a handful of lines and it is the
 * difference between a chart that reports data and one that decorates it — an
 * unconstrained spline through `[2, 9, 2]` bulges well past 9, which is a
 * reading the day never had.
 */
function monotonePath(points: Point[]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M ${points[0].x} ${points[0].y}`;
  if (n === 2) return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const run = points[i + 1].x - points[i].x;
    dx.push(run);
    slope.push(run === 0 ? 0 : (points[i + 1].y - points[i].y) / run);
  }

  const m: number[] = new Array(n);
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    // A turning point gets a flat tangent, which is what stops the bulge.
    m[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const sum = a * a + b * b;
    if (sum > 9) {
      const scale = 3 / Math.sqrt(sum);
      m[i] = scale * a * slope[i];
      m[i + 1] = scale * b * slope[i];
    }
  }

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < n - 1; i += 1) {
    const third = dx[i] / 3;
    d += ` C ${points[i].x + third} ${points[i].y + m[i] * third}`
      + ` ${points[i + 1].x - third} ${points[i + 1].y - m[i + 1] * third}`
      + ` ${points[i + 1].x} ${points[i + 1].y}`;
  }
  return d;
}

/**
 * A ceiling that divides into round numbers.
 *
 * Rounding the peak alone gives ticks like 9.8, 7.35, 4.9 — technically a
 * scale, useless as one. Rounding the *step* first and multiplying back up is
 * what puts 2.5 / 5 / 7.5 / 10 in the gutter.
 */
function niceCeiling(peak: number, divisions: number): number {
  if (peak <= 0 || !Number.isFinite(peak)) return divisions;
  const rough = peak / divisions;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const step = (
    normalized <= 1 ? 1
      : normalized <= 2 ? 2
        : normalized <= 2.5 ? 2.5
          : normalized <= 5 ? 5
            : 10
  ) * magnitude;
  return step * divisions;
}

/** Axis figures carry no unit — it is named once, in the section heading. */
function formatTick(value: number): string {
  if (value >= 1000) return `${Math.round(value / 100) / 10}k`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function format(value: number, decimals: number): string {
  return value.toFixed(decimals);
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

const useStyles = makeStyles((t) => ({
  wrap: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md, gap: t.spacing.md },

  tooltip: {
    position: 'absolute',
    top: 0,
    width: TOOLTIP_W,
    gap: 3,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderTopColor: t.colors.edgeHighlight,
  },
  tooltipHead: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: t.colors.textSecondary,
    textTransform: 'uppercase',
  },
  tooltipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tooltipName: { flex: 1, ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  tooltipValue: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },

  dot: { width: 7, height: 7, borderRadius: 3.5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  legendName: { ...typography.caption, fontSize: 12, color: t.colors.textSecondary },
  legendValue: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
}));
