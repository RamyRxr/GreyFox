import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { formatKg, monthName } from '@/lib';
import { makeStyles, springs, typography } from '@/theme';

export interface SessionBars {
  /** 'YYYY-MM-DD'. */
  date: string;
  sets: { reps: number; weightKg: number }[];
}

interface Props {
  sessions: SessionBars[];
  /** Height of the plotting area, in px. */
  height?: number;
  /** Tapping a date label opens that session. Omit to make the axis inert. */
  onSelectDay?: (date: string) => void;
}

const BAR_WIDTH = 16;
const BAR_GAP = 5;
const GROUP_GAP = 20;
/** Width of the left gutter the y-axis labels sit in. */
const AXIS_WIDTH = 34;
/** How many horizontal grid lines to draw, including the top one. */
const GRID_LINES = 4;
/** Stagger between neighbouring bars growing in, in ms. */
const GROW_STAGGER = 35;

/**
 * Every set you have ever done of one exercise.
 *
 * A line chart could only show one number per session — usually the top set —
 * which throws away the shape of the session. `12×25, 12×25, 10×30` and
 * `10×30, 12×25, 12×25` are different workouts and a line draws them
 * identically. So: **one bar per set**, height by weight, grouped by day.
 *
 * Three things make it readable without a legend. Reps sit above each bar, so
 * the two numbers that define a set are always together. A horizontal grid
 * behind the bars gives the heights a scale to be read against — bars floating
 * in space only support "taller than", never "how much". And tapping a bar
 * reveals its weight in place, because printing every weight at once is four
 * numbers per session competing with the reps already there.
 *
 * Drawn with plain views rather than a chart library: none of the RN chart
 * libraries has a grouped-bar-with-per-bar-labels mode, and they render their
 * own horizontal ScrollView, which fights the page's vertical one.
 */
export function SetBarChart({ sessions, height = 150, onSelectDay }: Props) {
  const styles = useStyles();

  /** `${dayIndex}:${setIndex}` of the bar whose weight is showing. */
  const [selected, setSelected] = useState<string | null>(null);

  const weights = sessions.flatMap((session) => session.sets.map((set) => set.weightKg));
  const best = Math.max(...weights, 0);

  /*
    The scale tops out at a round number above the best set rather than at the
    best set itself, so the tallest bar has room for its rep label and the grid
    lines land on figures worth reading.
  */
  const ceiling = stepCeiling(best);
  const ticks = Array.from({ length: GRID_LINES }, (_, index) =>
    Math.round((ceiling / (GRID_LINES - 1)) * (GRID_LINES - 1 - index)),
  );

  return (
    <View style={styles.wrap}>
      <View style={[styles.plot, { height }]}>
        {/* The grid does not scroll: a scale that slides is not a scale. */}
        <View style={styles.grid} pointerEvents="none">
          {ticks.map((tick, index) => (
            <View key={tick} style={styles.gridRow}>
              <Text style={styles.gridLabel}>{tick}</Text>
              <View
                style={[
                  styles.gridLine,
                  // The baseline is the axis itself, so it reads solid.
                  index === ticks.length - 1 && styles.gridBaseline,
                ]}
              />
            </View>
          ))}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.track}
          // Newest sessions sit on the right, so that is where to start.
          ref={(node) => node?.scrollToEnd({ animated: false })}
        >
          {sessions.map((session, dayIndex) => (
            <View key={session.date} style={[styles.group, { height }]}>
              <View style={styles.bars}>
                {session.sets.map((set, setIndex) => {
                  const key = `${dayIndex}:${setIndex}`;
                  return (
                    <Bar
                      key={key}
                      reps={set.reps}
                      weightKg={set.weightKg}
                      ratio={ceiling > 0 ? set.weightKg / ceiling : 0}
                      area={height}
                      isBest={set.weightKg === best && best > 0}
                      isSelected={selected === key}
                      delay={(dayIndex * 3 + setIndex) * GROW_STAGGER}
                      onPress={() => setSelected((current) => (current === key ? null : key))}
                    />
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      {/*
        The axis is its own scroll view rather than a row inside each group,
        so the dates sit under the baseline instead of inside the plot.
      */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.axis}
        ref={(node) => node?.scrollToEnd({ animated: false })}
        scrollEnabled={false}
      >
        {sessions.map((session) => (
          <Pressable
            key={session.date}
            style={[styles.axisCell, { width: cellWidth(session.sets.length) }]}
            onPress={onSelectDay ? () => onSelectDay(session.date) : undefined}
            accessibilityRole={onSelectDay ? 'button' : undefined}
            accessibilityLabel={onSelectDay ? `Open ${formatDateTick(session.date)}` : undefined}
          >
            <Text style={[styles.axisLabel, onSelectDay && styles.axisLabelLink]}>
              {formatDateTick(session.date)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.hint}>Tap a bar for its weight · reps sit above</Text>
        <View style={styles.legendItem}>
          <View style={styles.swatch} />
          <Text style={styles.hint}>best</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * One set.
 *
 * It grows from the baseline on mount, staggered along the row, which is what
 * makes the chart read as being drawn rather than simply appearing. Height is
 * animated on the UI thread; the label above it swaps between reps and weight
 * when tapped.
 */
function Bar({
  reps, weightKg, ratio, area, isBest, isSelected, delay, onPress,
}: {
  reps: number;
  weightKg: number;
  ratio: number;
  area: number;
  isBest: boolean;
  isSelected: boolean;
  delay: number;
  onPress: () => void;
}) {
  const styles = useStyles();

  // Leaves room above the tallest bar for the label that sits on top of it.
  const full = Math.max(4, ratio * (area - 18));
  const grown = useSharedValue(0);

  /*
    Started in an effect, not during render.

    A shared value is a mutable box, and writing to one while rendering is a
    side effect React is free to run twice. Growing from zero costs nothing
    visually — the first painted frame is a bar of no height, which is exactly
    where the animation begins anyway.
  */
  useEffect(() => {
    grown.value = withDelay(delay, withSpring(1, springs.lively));
  }, [delay, grown]);

  const barStyle = useAnimatedStyle(() => ({
    height: full * grown.value,
    opacity: grown.value,
  }));

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 2, right: 2 }}
      style={styles.barColumn}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${reps} reps at ${formatKg(weightKg)}`}
    >
      {isSelected ? (
        <Animated.View entering={FadeIn.duration(140)} style={styles.weightPill}>
          <Text style={styles.weightPillText}>{formatKg(weightKg)}</Text>
        </Animated.View>
      ) : (
        <Text style={styles.reps}>{reps}</Text>
      )}

      <Animated.View
        style={[
          styles.bar,
          barStyle,
          isBest && styles.barBest,
          isSelected && styles.barSelected,
        ]}
      />
    </Pressable>
  );
}

/** How wide one day's group is, so the axis cell underneath lines up with it. */
function cellWidth(setCount: number): number {
  return setCount * BAR_WIDTH + Math.max(0, setCount - 1) * BAR_GAP;
}

/**
 * A round number at or above the heaviest set, for the top of the scale.
 *
 * Grid lines land on 20/40/60/80 rather than on 19.4/38.8/58.2, which is the
 * difference between a scale you can read a bar against and four arbitrary
 * lines.
 */
/*
  Not the same function as `niceCeiling` in `trend-chart`, despite having worn
  the same name. That one picks a step so the axis divides into round numbers;
  this one snaps to a fixed ladder of 5/10/20/50 because a set chart's axis is
  kilograms and those are the numbers plates come in. Two different jobs under
  one name is how someone ends up "fixing" one of them in the other's file.
*/
function stepCeiling(best: number): number {
  if (best <= 0) return 10;
  const step = best > 200 ? 50 : best > 60 ? 20 : best > 20 ? 10 : 5;
  return Math.ceil((best * 1.1) / step) * step;
}

/** 'YYYY-MM-DD' -> 'Aug 19'. */
function formatDateTick(date: string): string {
  return `${monthName(date)} ${Number(date.split('-')[2])}`;
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: 6 },
  plot: { paddingLeft: AXIS_WIDTH, paddingRight: t.spacing.lg },

  /* --- grid --- */
  grid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: t.spacing.lg,
    bottom: 0,
    justifyContent: 'space-between',
  },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gridLabel: {
    width: AXIS_WIDTH - 6,
    textAlign: 'right',
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  gridLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },
  gridBaseline: { height: 1, backgroundColor: t.colors.neutral700 },

  /* --- bars --- */
  track: { gap: GROUP_GAP, alignItems: 'flex-end' },
  group: { justifyContent: 'flex-end' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: BAR_GAP },
  barColumn: { alignItems: 'center', gap: 3 },
  bar: {
    width: BAR_WIDTH,
    backgroundColor: t.colors.accentDeep,
    // A rounded cap, square where it meets the baseline — the RN equivalent of
    // the reference's `lineCap="round"`.
    borderTopLeftRadius: BAR_WIDTH / 2,
    borderTopRightRadius: BAR_WIDTH / 2,
  },
  barBest: { backgroundColor: t.colors.gold },
  barSelected: { backgroundColor: t.colors.accentBright },
  reps: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  weightPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.accent,
  },
  weightPillText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: t.colors.onAccent,
    fontVariant: ['tabular-nums'],
  },

  /* --- axis --- */
  axis: { paddingLeft: AXIS_WIDTH, paddingRight: t.spacing.lg, gap: GROUP_GAP },
  axisCell: { alignItems: 'center', paddingTop: 2 },
  axisLabel: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  axisLabelLink: { color: t.colors.accent, fontWeight: '600' },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: AXIS_WIDTH,
    paddingRight: t.spacing.lg,
    paddingTop: 2,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 7, height: 7, borderRadius: 2, backgroundColor: t.colors.gold },
  hint: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
}));
