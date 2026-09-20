import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  Easing, useAnimatedProps, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { formatNumber } from '@/lib';
import { colors, makeStyles, radius as radii, typography } from '@/theme';
import type { Segment } from './stacked-bar';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** As wide as the chart may get, and the fallback before the first layout. */
const MAX_SIZE = 270;
const DEFAULT_SIZE = 230;
/** How far a chosen slice slides out of the circle. */
const EXPLODE = 10;
/** Room kept around the circle so an exploded slice is not clipped. */
const MARGIN = EXPLODE + 4;
/** One slice's fade-in, and the stagger between them. */
const SWEEP_MS = 420;
const STAGGER_MS = 60;

interface Props {
  /** One per category, in display order. Zero-valued ones are dropped. */
  slices: Segment[];
  /** What the whole circle stands for — a day, so 24. */
  total: number;
}

/**
 * **Parked, not deleted.** The day as one divided circle was the third page of
 * a chart deck on Today; that deck is gone and this is not rendered anywhere.
 * It is kept because the question it answers — where did the day actually go —
 * is a real one that no other chart here answers.
 *
 * Where the day went, as one divided circle.
 *
 * The third view of the same numbers, and the only one that treats them as
 * *parts of a whole*. The rings race each category to its own target and the
 * bars compare those races against each other; both are about goals. This one
 * ignores goals entirely and asks how a fixed twenty-four hours was actually
 * spent — which the others cannot answer, because a target says nothing about
 * what the rest of the day did.
 *
 * That is why it belongs to Hours alone. A day has exactly 24 hours, so the
 * parts genuinely sum to a whole and the unclaimed remainder is real. Grams of
 * protein are not a slice of anything, and a pie of them would invent a whole
 * that does not exist.
 *
 * **The unaccounted hours are a slice too, in grey.** Leaving them out would
 * scale the logged hours up to fill the circle and quietly turn "six hours of
 * a day" into "all of it". The gap is the most informative part of the chart.
 *
 * **Solid wedges, not a ring.** A donut keeps a hole for a running total, and
 * that total is already the first thing the Hours section says. Filled wedges
 * give the small slices more area to be seen and touched, which is what this
 * chart is for.
 */
export function HoursPie({ slices, total }: Props) {
  const styles = useStyles();

  const [available, setAvailable] = useState(0);
  /** Which slice is being read, or null for the day as a whole. */
  const [selected, setSelected] = useState<string | null>(null);

  const drawn = slices.filter((slice) => slice.value > 0);
  const logged = drawn.reduce((sum, slice) => sum + slice.value, 0);
  const free = Math.max(total - logged, 0);

  const size = Math.min(MAX_SIZE, available > 0 ? available : DEFAULT_SIZE);
  const centre = size / 2;
  const pieRadius = centre - MARGIN;

  /*
    The grey remainder rides at the end, so the logged hours run from twelve
    o'clock and the gap closes the circle.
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
   * Not `onPress` on the wedges: a tap near the centre sits inside every one
   * of them, and which reports the hit then depends on draw order rather than
   * on where the finger is. An angle answers exactly, and the radius check
   * turns a tap on the empty corners into a deselect rather than a wrong
   * guess.
   */
  const pickAt = (x: number, y: number) => {
    const dx = x - centre;
    const dy = y - centre;
    // Generous by one explode's worth, so a chosen slice stays touchable
    // after it has slid outwards.
    if (Math.sqrt(dx * dx + dy * dy) > pieRadius + EXPLODE) {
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

  if (logged === 0) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.empty}>Log an hour and the day starts filling in.</Text>
      </View>
    );
  }

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      {/*
        The readout sits above the circle, where a pie has nowhere to put it.

        A donut could hold this in the middle; solid wedges cannot, and laying
        text over them would be unreadable against five different colours. It
        keeps its height whether or not anything is selected, so choosing a
        slice does not shift the chart under your finger.
      */}
      <View style={styles.readout}>
        {chosen ? (
          <>
            <Text style={styles.readoutValue}>
              {Math.round((chosen.value / total) * 100)}%
            </Text>
            <View style={[styles.readoutDot, { backgroundColor: chosen.color }]} />
            <Text style={styles.readoutName} numberOfLines={1}>{chosen.label}</Text>
            <Text style={styles.readoutSub}>{formatNumber(chosen.value)} of {total} h</Text>
          </>
        ) : (
          <>
            <Text style={styles.readoutValue}>{formatNumber(logged)}</Text>
            <Text style={styles.readoutSub}>
              of {total} h accounted for · touch a slice
            </Text>
          </>
        )}
      </View>

      <View
        style={{ width: size, height: size }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(event) =>
          pickAt(event.nativeEvent.locationX, event.nativeEvent.locationY)
        }
        accessibilityRole="image"
        accessibilityLabel={`The day divided: ${positioned
          .map((part) => `${part.label} ${formatNumber(part.value)} hours`)
          .join(', ')}`}
      >
        <Svg width={size} height={size}>
          {positioned.map((part, index) => (
            <Slice
              key={part.id}
              index={index}
              centre={centre}
              radius={pieRadius}
              color={part.color}
              from={(part.start / total) * 360}
              to={((part.start + part.value) / total) * 360}
              chosen={chosen?.id === part.id}
              dimmed={chosen !== null && chosen.id !== part.id}
            />
          ))}
        </Svg>
      </View>
    </View>
  );
}

/**
 * One wedge.
 *
 * Drawn from the centre out, with a stroke in the page colour along its edges
 * — which is what separates neighbouring slices without a gap that would
 * distort their areas. A pie's whole claim is that area is proportional to
 * value, so the divider has to sit *on* the boundary rather than take space
 * from either side of it.
 */
function Slice({
  index, centre, radius, color, from, to, chosen, dimmed,
}: {
  index: number;
  centre: number;
  radius: number;
  color: string;
  from: number;
  to: number;
  /** Slides out of the circle and keeps its full colour. */
  chosen: boolean;
  /** Recedes while a different slice is being read. */
  dimmed: boolean;
}) {
  const grown = useSharedValue(0);
  const faded = useSharedValue(1);

  useEffect(() => {
    grown.value = withDelay(
      index * STAGGER_MS,
      withTiming(1, { duration: SWEEP_MS, easing: Easing.out(Easing.cubic) }),
    );
  }, [grown, index]);

  useEffect(() => {
    faded.value = withTiming(dimmed ? 0.28 : 1, { duration: 160 });
  }, [faded, dimmed]);

  const animated = useAnimatedProps(() => ({ opacity: grown.value * faded.value }));

  /*
    A chosen slice slides along its own bisector. The offset moves the wedge's
    centre rather than scaling it, so the arc stays a true arc of the same
    radius and the slice keeps its share of the circle.
  */
  const middle = (from + to) / 2;
  const push = chosen ? EXPLODE : 0;
  const radians = ((middle - 90) * Math.PI) / 180;
  const cx = centre + Math.cos(radians) * push;
  const cy = centre + Math.sin(radians) * push;

  return (
    <AnimatedPath
      d={wedge(cx, cy, radius, from, to)}
      fill={color}
      stroke={colors.bg}
      strokeWidth={chosen ? 3 : 2}
      strokeLinejoin="round"
      animatedProps={animated}
    />
  );
}

/** A wedge from the centre, measured clockwise from twelve o'clock. */
function wedge(cx: number, cy: number, r: number, fromDeg: number, toDeg: number): string {
  const point = (deg: number) => {
    // -90 so zero degrees is twelve o'clock rather than three.
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${cx + r * Math.cos(rad)} ${cy + r * Math.sin(rad)}`;
  };
  /*
    A slice covering the whole day would have identical start and end points,
    and an arc between two identical points renders nothing. Stopping a
    fraction short keeps it a circle to the eye and a drawable path to SVG.
  */
  const end = toDeg - fromDeg >= 360 ? fromDeg + 359.99 : toDeg;
  const large = end - fromDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${point(fromDeg)} A ${r} ${r} 0 ${large} 1 ${point(end)} Z`;
}

const useStyles = makeStyles((t) => ({
  wrap: {
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.lg,
  },
  /* A fixed minimum height, so selecting a slice never moves the t.chart. */
  readout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
    minHeight: 30,
    paddingHorizontal: t.spacing.md,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  readoutValue: {
    ...typography.statValue,
    fontSize: 17,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  readoutDot: { width: 7, height: 7, borderRadius: 4 },
  readoutName: { ...typography.caption, fontSize: 13, color: t.colors.textSecondary },
  readoutSub: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  empty: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingVertical: t.spacing.xxl,
  },
}));
