import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle, useSharedValue, withDelay, withSpring,
} from 'react-native-reanimated';

import { colors, radius, spacing, springs, typography } from '@/theme';
import type { Ring } from './activity-rings';

/**
 * How many ticks one bar is cut into.
 *
 * A round number you can read a fraction off without counting: a bar half full
 * is plainly eight of sixteen. Finer than this and the ticks stop being
 * countable and become a solid bar with gaps in it; coarser and a small amount
 * of progress cannot show at all.
 */
const TICKS = 16;
/** Delay between one tick lighting up and the next. See `Tick`. */
const STAGGER_MS = 22;

/**
 * The same targets as the rings, read across instead of around.
 *
 * The rings answer "how is each one going", one race at a time, and they are
 * very good at that and bad at the other question — concentric arcs have
 * different circumferences, so two rings at the same fraction look nothing
 * alike and cannot be compared by eye. This is the comparison view: every bar
 * the same length, starting at the same place, so "which am I furthest behind
 * on" is a glance rather than an inference.
 *
 * **Ticks rather than a solid fill.** An empty bar and a bar at three percent
 * look identical when the fill is continuous. Cut into sixteen, the track
 * reads as a thing with a length even when nothing has been done yet — so it
 * says "sixteen to go" rather than "nothing here", which is the more useful
 * thing for a bar you are meant to fill.
 */
export function ProgressBars({ rings }: { rings: Ring[] }) {
  if (rings.length === 0) return null;

  return (
    <View style={styles.wrap}>
      {rings.map((ring) => {
        const fraction = ring.target > 0 ? ring.current / ring.target : 0;
        // Capped for the drawing, not for the reading: going over target fills
        // the bar and the numbers above still say by how much.
        const filled = Math.round(Math.min(Math.max(fraction, 0), 1) * TICKS);
        const met = fraction >= 1;

        return (
          <View key={ring.id} style={styles.row}>
            <View style={styles.head}>
              <Text style={styles.name} numberOfLines={1}>{ring.label}</Text>
              <Text style={[styles.value, met && { color: ring.color }]}>
                {round(ring.current)}
                <Text style={styles.target}>
                  {' / '}{round(ring.target)} {ring.unit}
                </Text>
              </Text>
            </View>

            <View
              style={styles.track}
              accessibilityRole="progressbar"
              accessibilityLabel={
                `${ring.label}, ${round(ring.current)} of ${round(ring.target)} ${ring.unit}`
              }
            >
              {Array.from({ length: TICKS }, (_, index) => (
                <Tick
                  key={index}
                  index={index}
                  on={index < filled}
                  color={ring.color}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * One tick, springing in when it is reached.
 *
 * Staggered left to right so a bar fills rather than appearing filled. The
 * stagger is capped: at sixteen ticks an even delay per tick would take most
 * of a second to cross one bar, and there are several bars.
 *
 * It springs on the way in and eases on the way out. Earning a tick is worth a
 * little overshoot; losing one — correcting a number down — is not, and a
 * bar that bounced backwards would read as a mistake being celebrated.
 */
function Tick({ index, on, color }: { index: number; on: boolean; color: string }) {
  const filled = useSharedValue(0);

  useEffect(() => {
    filled.value = on
      ? withDelay(index * STAGGER_MS, withSpring(1, springs.lively))
      : withSpring(0, springs.crisp);
  }, [filled, on, index]);

  const style = useAnimatedStyle(() => ({
    opacity: filled.value,
    // Grows out of the track rather than fading over it.
    transform: [{ scaleY: 0.6 + filled.value * 0.4 }],
  }));

  return (
    <View style={[styles.tick, styles.tickEmpty]}>
      <Animated.View
        style={[styles.tickFill, { backgroundColor: color }, style]}
      />
    </View>
  );
}

/** Whole numbers where they are whole, one decimal where they are not. */
function round(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  row: { gap: 5 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flex: 1, ...typography.caption, fontSize: 12, color: colors.textSecondary },
  value: {
    ...typography.value,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  /* The reference, not the reading — see the same pairing on the grid cells. */
  target: { ...typography.caption, fontSize: 12, fontWeight: '400', color: colors.textFaint },
  track: { flexDirection: 'row', gap: 3 },
  tick: {
    flex: 1,
    height: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  /* Sits inside the outline, so an unfilled tick keeps its own shape. */
  tickFill: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: radius.pill,
  },
  /*
    An outline, not a fill. An unfilled tick has to read as "something that has
    not happened yet" rather than as a dimmer version of one that has.
  */
  tickEmpty: { backgroundColor: 'transparent', borderColor: colors.divider },
});
