import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, useAnimatedProps, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { colors, spacing, typography } from '@/theme';
import type { Segment } from './stacked-bar';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** As wide as the chart may get, and the fallback before the first layout. */
const MAX_SIZE = 260;
const DEFAULT_SIZE = 220;
/** How thick the ring is. A donut, not a pie — the middle carries the total. */
const THICKNESS = 34;
/** One slice's sweep, and the stagger between them. */
const SWEEP_MS = 900;
const STAGGER_MS = 70;

interface Props {
  /** One per category, in display order. Zero-valued ones are dropped. */
  slices: Segment[];
  /** What the whole circle stands for — a day, so 24. */
  total: number;
}

/**
 * Where the day went, as one divided circle.
 *
 * The third view of the same numbers, and the only one that treats them as
 * *parts of a whole*. The rings race each category to its own target and the
 * bars compare those races against each other; both are about goals. This one
 * ignores goals entirely and asks a different question — how was a fixed
 * twenty-four hours actually spent — which is the question the others cannot
 * answer, because a target says nothing about what the rest of the day did.
 *
 * That is also why it belongs to Hours alone. A day has exactly 24 hours, so
 * the parts genuinely do sum to a whole and the unclaimed remainder is real
 * and worth drawing. Nutrition has no such ceiling: grams of protein are not a
 * slice of anything, and a pie of them would invent a whole that does not
 * exist.
 *
 * **The unaccounted hours are a slice too, in grey.** Leaving them out would
 * scale the logged hours up to fill the circle and quietly turn "six hours of
 * a day" into "all of it". The gap is the most informative part of this chart.
 */
export function HoursPie({ slices, total }: Props) {
  const [available, setAvailable] = useState(0);

  const drawn = slices.filter((slice) => slice.value > 0);
  const logged = drawn.reduce((sum, slice) => sum + slice.value, 0);
  const free = Math.max(total - logged, 0);

  const size = Math.min(MAX_SIZE, available > 0 ? available : DEFAULT_SIZE);
  const radius = (size - THICKNESS) / 2;
  const circumference = radius * 2 * Math.PI;

  /*
    The grey remainder rides at the end of the list, so the logged hours run
    from twelve o'clock and the gap closes the circle.
  */
  const parts = [
    ...drawn,
    ...(free > 0
      ? [{ id: '__free', label: 'Unaccounted', value: free, color: colors.neutral700 }]
      : []),
  ];

  // Where each slice starts, as a running total of what came before it.
  let running = 0;
  const positioned = parts.map((part) => {
    const start = running;
    running += part.value;
    return { ...part, start };
  });

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      {logged === 0 ? (
        <Text style={styles.empty}>Log an hour and the day starts filling in.</Text>
      ) : (
        <>
          <View style={[styles.plot, { width: size, height: size }]}>
            <Svg width={size} height={size}>
              {positioned.map((part, index) => (
                <Slice
                  key={part.id}
                  index={index}
                  centre={size / 2}
                  radius={radius}
                  circumference={circumference}
                  color={part.color}
                  fraction={part.value / total}
                  startFraction={part.start / total}
                />
              ))}
            </Svg>

            <View style={styles.hub} pointerEvents="none">
              <Text style={styles.hubValue}>{round(logged)}</Text>
              <Text style={styles.hubLabel}>of {total} h</Text>
            </View>
          </View>

          {/*
            A legend, which the other two views do not need.

            There they each carry their own names — written along the ring, or
            above the bar. A slice has nowhere to put a word that stays legible
            at every size, so the names go underneath and the colour is what
            joins them up.
          */}
          <View style={styles.legend}>
            {positioned.map((part) => (
              <View key={part.id} style={styles.legendItem}>
                <View style={[styles.swatch, { backgroundColor: part.color }]} />
                <Text style={styles.legendLabel} numberOfLines={1}>
                  {part.label}
                </Text>
                <Text style={styles.legendValue}>{round(part.value)}h</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

/**
 * One slice, drawn as a dashed stroke rather than a filled wedge.
 *
 * A donut segment as a path needs two arcs and four trigonometric corner
 * points, and gets the sweep flags wrong past a half turn. A circle whose dash
 * is exactly as long as the slice does the same job in two numbers, which is
 * also how the progress rings are drawn — so the two charts share their
 * geometry rather than each having their own.
 */
function Slice({
  index, centre, radius, circumference, color, fraction, startFraction,
}: {
  index: number;
  centre: number;
  radius: number;
  circumference: number;
  color: string;
  fraction: number;
  startFraction: number;
}) {
  const grown = useSharedValue(0);

  useEffect(() => {
    grown.value = withDelay(
      index * STAGGER_MS,
      withTiming(1, { duration: SWEEP_MS, easing: Easing.out(Easing.cubic) }),
    );
  }, [grown, index, fraction]);

  const animated = useAnimatedProps(() => ({
    strokeDasharray: [circumference * fraction * grown.value, circumference],
  }));

  return (
    <AnimatedCircle
      cx={centre}
      cy={centre}
      r={radius}
      fill="none"
      stroke={color}
      strokeWidth={THICKNESS}
      animatedProps={animated}
      // Negative, because a dash offset runs the opposite way to the sweep.
      strokeDashoffset={-circumference * startFraction}
      // Twelve o'clock, not three.
      originX={centre}
      originY={centre}
      rotation={-90}
    />
  );
}

function round(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  plot: { alignItems: 'center', justifyContent: 'center' },
  hub: { position: 'absolute', alignItems: 'center' },
  hubValue: {
    ...typography.statValue,
    fontSize: 26,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  hubLabel: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  legendLabel: { ...typography.caption, fontSize: 12, color: colors.textSecondary },
  legendValue: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    textAlign: 'center',
    paddingVertical: spacing.xxl,
  },
});
