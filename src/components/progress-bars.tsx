import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';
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
                <View
                  key={index}
                  style={[
                    styles.tick,
                    index < filled
                      ? { backgroundColor: ring.color, borderColor: ring.color }
                      : styles.tickEmpty,
                  ]}
                />
              ))}
            </View>
          </View>
        );
      })}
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
  },
  /*
    An outline, not a fill. An unfilled tick has to read as "something that has
    not happened yet" rather than as a dimmer version of one that has.
  */
  tickEmpty: { backgroundColor: 'transparent', borderColor: colors.divider },
});
