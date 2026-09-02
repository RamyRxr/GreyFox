import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { colors, spacing, typography } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface Ring {
  id: string;
  label: string;
  color: string;
  /** What has been logged so far. */
  current: number;
  /** What is being aimed at. Rings are only drawn for a real target. */
  target: number;
  /** Printed after both numbers — "kcal", "g". */
  unit: string;
}

/** The outermost ring's diameter. Each one inside is a band narrower. */
const OUTER = 168;
const STROKE = 13;
/** Air between rings, so neighbouring arcs do not read as one thick band. */
const GAP = 4;
/** How long one ring takes to sweep round, and the stagger between them. */
const SWEEP_MS = 1100;
const STAGGER_MS = 130;

/**
 * Concentric progress rings — one per value with a target.
 *
 * Replaces a stacked bar that could only ever describe one thing: kcal against
 * its goal. Nutrition is several goals at once, and they are not parts of a
 * whole — 40 g of protein is not a slice of 2,400 kcal — so a bar divided
 * between them was the wrong shape for the data. Concentric rings say
 * "several independent races, each to its own finish", which is what this is.
 *
 * **A ring per target, not per field.** A value with no goal has no fraction
 * to draw; it appears in the list beside the rings with its total and no arc.
 *
 * Ported from a web reference built on Motion and SVG. The arithmetic is the
 * same — circumference, dash offset — but the animation runs through
 * Reanimated on the UI thread rather than through CSS.
 */
export function ActivityRings({ rings }: { rings: Ring[] }) {
  if (rings.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={[styles.plot, { width: OUTER, height: OUTER }]}>
        {rings.map((ring, index) => (
          <RingArc key={ring.id} ring={ring} index={index} />
        ))}
      </View>

      <View style={styles.legend}>
        {rings.map((ring) => {
          const percent = Math.round((ring.current / ring.target) * 100);
          return (
            <View key={ring.id} style={styles.legendItem}>
              <View style={styles.legendHead}>
                <View style={[styles.dot, { backgroundColor: ring.color }]} />
                <Text style={styles.legendLabel} numberOfLines={1}>
                  {ring.label.toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.legendValue, { color: ring.color }]}>
                {Math.round(ring.current).toLocaleString()}
                <Text style={styles.legendTarget}>
                  {' / '}{ring.target.toLocaleString()} {ring.unit}
                </Text>
              </Text>
              <Text style={styles.legendPercent}>
                {percent >= 100 ? 'target reached' : `${percent}%`}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * One ring.
 *
 * Rotated a quarter turn so it starts at twelve o'clock rather than at three,
 * because a progress arc that begins on the right reads as already underway.
 *
 * The arc is capped at a full turn. Eating twice your protein goal is worth
 * knowing — the legend says 200% — but a ring that laps itself just looks like
 * a ring that has not moved.
 */
function RingArc({ ring, index }: { ring: Ring; index: number }) {
  const size = OUTER - index * (STROKE + GAP) * 2;
  const radius = (size - STROKE) / 2;
  const circumference = radius * 2 * Math.PI;
  const fraction = Math.min(ring.current / ring.target, 1);

  // Starts empty and sweeps to its value, so the ring draws itself in.
  const offset = useSharedValue(circumference);

  useEffect(() => {
    offset.value = withDelay(
      index * STAGGER_MS,
      withTiming(circumference * (1 - fraction), {
        duration: SWEEP_MS,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [circumference, fraction, index, offset]);

  const animated = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));

  return (
    <View style={styles.ring}>
      <Svg width={size} height={size}>
        {/* The track: the whole distance, so an arc reads as a fraction of it. */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.inset}
          strokeWidth={STROKE}
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ring.color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animated}
          // Twelve o'clock, not three.
          originX={size / 2}
          originY={size / 2}
          rotation={-90}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  plot: { alignItems: 'center', justifyContent: 'center' },
  /* Every ring occupies the same box and is centred in it. */
  ring: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: { flex: 1, gap: spacing.md },
  legendItem: { gap: 1 },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  legendLabel: {
    ...typography.caption,
    fontSize: 9.5,
    letterSpacing: 0.7,
    color: colors.textMuted,
  },
  legendValue: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  legendTarget: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textFaint,
  },
  legendPercent: { ...typography.caption, fontSize: 10, color: colors.textFaint },
});
