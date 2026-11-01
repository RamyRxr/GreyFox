import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle, useSharedValue, withDelay, withSpring,
} from 'react-native-reanimated';
import { ChartBarIcon } from 'phosphor-react-native';

import { useStrings } from '@/i18n';
import { colors, makeStyles, spacing, springs, typography } from '@/theme';

/**
 * One target being worked towards.
 *
 * Lived in `activity-rings.tsx` until the rings were taken off Today. The
 * shape outlived the chart that named it, which is the usual reason a type
 * ends up in a file nobody imports any more.
 */
export interface Ring {
  id: string;
  label: string;
  color: string;
  /** What has been logged so far. */
  current: number;
  /** What is being aimed at. A bar is only drawn for a real target. */
  target: number;
  /** Printed after both numbers — "kcal", "g". */
  unit: string;
}

/**
 * How many ticks one bar is cut into.
 *
 * A round number you can read a fraction off without counting: a bar half full
 * is plainly eight of sixteen. Finer than this and the ticks stop being
 * countable and become a solid bar with gaps in it; coarser and a small amount
 * of progress cannot show at all.
 *
 * The bar's margin is a separate matter and lives on `row` — it was briefly
 * paid for out of this number instead, which shortened the track by making it
 * say something different.
 */
const TICKS = 16;

/** Delay between one tick lighting up and the next. See `Tick`. */
const STAGGER_MS = 22;

/** Head, gap and track — the height of one bar and its label. */
const ROW_HEIGHT = 30;
const ROW_GAP = spacing.md;

/**
 * Room kept for the chart whether or not there is a chart.
 *
 * Three bars' worth. Below that the bars sit centred in it, so one target does
 * not leave the grid underneath pinned to the top of an otherwise empty panel;
 * above it the panel simply grows. Reserving the space is what stops the card
 * changing height every time a target is set.
 */
const ROOM = ROW_HEIGHT * 3 + ROW_GAP * 2;

interface Props {
  rings: Ring[];
  /** A line above the chart saying what it is about. */
  title?: string;
  /** What to say when there is nothing to draw. */
  empty?: string;
}

/**
 * Every target as a bar, read across.
 *
 * This used to be one page of a swipeable deck whose other pages were rings
 * and, for hours, a pie. Both were better looking and worse at the only
 * question this panel asks — "which am I furthest behind on" — because
 * concentric arcs have different circumferences, so two rings at the same
 * fraction look nothing alike and cannot be compared by eye. Every bar here is
 * the same length and starts at the same place, so the comparison is a glance
 * rather than an inference.
 *
 * **Ticks rather than a solid fill.** An empty bar and a bar at three percent
 * look identical when the fill is continuous. Cut into ticks, the track reads
 * as a thing with a length even when nothing has been done yet — so it says
 * "sixteen to go" rather than "nothing here", which is the more useful thing
 * for a bar you are meant to fill.
 */
export function ProgressBars({ rings, title, empty }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const number = t.format.number;

  return (
    <View style={styles.wrap}>
      {title ? <Text style={styles.title}>{title}</Text> : null}

      <View style={styles.stage}>
        {rings.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <ChartBarIcon size={18} color={colors.textFaint} />
            </View>
            <Text style={styles.emptyText}>
              {empty ?? t.graphs.progress.empty}
            </Text>
          </View>
        ) : (
          rings.map((ring) => {
            const fraction = ring.target > 0 ? ring.current / ring.target : 0;
            // Capped for the drawing, not for the reading: going over target
            // fills the bar and the numbers above still say by how much.
            const filled = Math.round(Math.min(Math.max(fraction, 0), 1) * TICKS);
            const met = fraction >= 1;

            return (
              <View key={ring.id} style={styles.row}>
                <View style={styles.head}>
                  <Text style={styles.name} numberOfLines={1}>{ring.label}</Text>
                  <Text style={[styles.value, met && { color: ring.color }]}>
                    {number(ring.current)}
                    <Text style={styles.target}>
                      {' / '}{number(ring.target)} {ring.unit}
                    </Text>
                  </Text>
                </View>

                <View
                  style={styles.track}
                  accessibilityRole="progressbar"
                  accessibilityLabel={t.graphs.progress.of(
                    ring.label, number(ring.current), number(ring.target), ring.unit,
                  )}
                >
                  {Array.from({ length: TICKS }, (unused, index) => (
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
          })
        )}
      </View>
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
 * little overshoot; losing one — correcting a number down — is not, and a bar
 * that bounced backwards would read as a mistake being celebrated.
 */
function Tick({ index, on, color }: { index: number; on: boolean; color: string }) {
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  wrap: { paddingVertical: t.spacing.sm, gap: 4 },
  title: {
    ...typography.caption,
    fontSize: 14,
    color: t.colors.textMuted,
    textAlign: 'center',
    paddingTop: 2,
  },
  /*
    The space the t.chart occupies whether or not it has anything in it.

    Centred, so one bar sits in the middle of the room rather than at the top
    of it and two sit as a pair. Past three the height is the bars' own and
    this stops mattering.
  */
  stage: { minHeight: ROOM, justifyContent: 'center', gap: ROW_GAP },
  /*
    The bar's margin.

    The track ran to the edges of the panel, which left it touching the border
    of the card it sits in. The label above carries the same padding on
    purpose: a name that starts where its track starts reads as belonging to
    it, and it used to start at the panel's edge instead.
  */
  row: { gap: 5, paddingHorizontal: 32 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  name: { flex: 1, ...typography.caption, fontSize: 12, color: t.colors.textSecondary },
  value: {
    ...typography.value,
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  /* The reference, not the reading — see the same pairing on the grid cells. */
  target: { ...typography.caption, fontSize: 12, fontWeight: '400', color: t.colors.textFaint },
  track: { flexDirection: 'row', gap: 3 },
  tick: {
    flex: 1,
    height: 9,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  /* Sits inside the outline, so an unfilled tick keeps its own shape. */
  tickFill: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: t.radius.pill,
  },
  /*
    An outline, not a fill. An unfilled tick has to read as "something that has
    not happened yet" rather than as a dimmer version of one that has.
  */
  tickEmpty: { backgroundColor: 'transparent', borderColor: t.colors.divider },
  empty: { alignItems: 'center', gap: 7, paddingHorizontal: t.spacing.xxl },
  emptyIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  emptyText: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 17,
  },
}));
