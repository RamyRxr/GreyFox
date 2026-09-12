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
  /** Which slice is being inspected, or null for the whole day. */
  const [selected, setSelected] = useState<string | null>(null);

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

  const chosen = positioned.find((part) => part.id === selected) ?? null;

  /**
   * Which slice is under a touch, worked out from its angle.
   *
   * Not `onPress` on the slices themselves: they are drawn as dashed strokes
   * on one full circle, and hit testing against a dash is not dependable
   * across platforms — the whole ring answers, and whichever circle is on top
   * wins regardless of where the visible segment is. The angle is exact and
   * needs nothing from the renderer.
   */
  const pickAt = (x: number, y: number) => {
    const centre = size / 2;
    const dx = x - centre;
    const dy = y - centre;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Outside the band is a tap on the background: clear rather than guess.
    if (distance < radius - THICKNESS / 2 || distance > radius + THICKNESS / 2) {
      setSelected(null);
      return;
    }

    // +90 so zero is twelve o'clock, matching how the slices are laid out.
    let degrees = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (degrees < 0) degrees += 360;
    const at = (degrees / 360) * total;

    const hit = positioned.find(
      (part) => at >= part.start && at < part.start + part.value,
    );
    setSelected((current) => (hit && hit.id !== current ? hit.id : null));
  };

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      {logged === 0 ? (
        <Text style={styles.empty}>Log an hour and the day starts filling in.</Text>
      ) : (
        <>
          <View
            style={[styles.plot, { width: size, height: size }]}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(event) =>
              pickAt(event.nativeEvent.locationX, event.nativeEvent.locationY)
            }
            accessibilityRole="image"
            accessibilityLabel={`The day divided: ${positioned
              .map((part) => `${part.label} ${round(part.value)} hours`)
              .join(', ')}`}
          >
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
                  // Everything recedes when one slice is being read.
                  dimmed={chosen !== null && chosen.id !== part.id}
                />
              ))}
            </Svg>

            {/*
              The middle answers whichever question was asked: the day as a
              whole by default, and the slice you touched while you are
              touching it. A percentage rather than hours, because that is the
              thing a divided circle is actually showing and the hours are
              already on every other view.
            */}
            <View style={styles.hub} pointerEvents="none">
              {chosen ? (
                <>
                  <Text style={styles.hubValue}>
                    {Math.round((chosen.value / total) * 100)}%
                  </Text>
                  <Text style={[styles.hubLabel, { color: chosen.color }]} numberOfLines={1}>
                    {chosen.label}
                  </Text>
                  <Text style={styles.hubSub}>{round(chosen.value)} of {total} h</Text>
                </>
              ) : (
                <>
                  <Text style={styles.hubValue}>{round(logged)}</Text>
                  <Text style={styles.hubLabel}>of {total} h</Text>
                </>
              )}
            </View>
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
  index, centre, radius, circumference, color, fraction, startFraction, dimmed,
}: {
  index: number;
  centre: number;
  radius: number;
  circumference: number;
  color: string;
  fraction: number;
  startFraction: number;
  /** Recedes while a different slice is being read. */
  dimmed: boolean;
}) {
  const grown = useSharedValue(0);

  useEffect(() => {
    grown.value = withDelay(
      index * STAGGER_MS,
      withTiming(1, { duration: SWEEP_MS, easing: Easing.out(Easing.cubic) }),
    );
  }, [grown, index, fraction]);

  const faded = useSharedValue(1);
  useEffect(() => {
    faded.value = withTiming(dimmed ? 0.22 : 1, { duration: 160 });
  }, [faded, dimmed]);

  const animated = useAnimatedProps(() => ({
    strokeDasharray: [circumference * fraction * grown.value, circumference],
    opacity: faded.value,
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
  hubSub: { ...typography.caption, fontSize: 12, color: colors.textFaint },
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
