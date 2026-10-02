import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { formatKg, monthName, plural, setAxisTicks } from '@/lib';
import { makeStyles, springs, typography } from '@/theme';

/** One piece of work: a weight, and the reps done at it. */
export interface SetBarPart {
  reps: number;
  weightKg: number;
  /**
   * This part is the exercise's best set. Decided by the caller with
   * `bestSet` — the rule every "best" in the app follows — so the gold bar
   * here and the badge beside the history name the same set. The chart only
   * paints it: ranking by bar height made the heaviest body-weight day the
   * best set of pull-ups.
   */
  best?: boolean;
}

export interface SessionBars {
  /** 'YYYY-MM-DD'. */
  date: string;
  /**
   * One entry per **set**, each holding that set's parts in the order they
   * were performed.
   *
   * A plain set is a one-part set. A dropped set — `8 × 14 kg` straight into
   * `4 × 12 kg` — is one entry with two parts, and it draws as one bar, not
   * two: it was one set, with one rest after it.
   */
  sets: SetBarPart[][];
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
/** Horizontal grid lines, including the baseline — so four intervals. */
const GRID_LINES = 5;
/** Stagger between neighbouring bars growing in, in ms. */
const GROW_STAGGER = 35;
/** Room above the tallest bar for the label that sits on it. */
const LABEL_ROOM = 18;
/** A band this short would be untappable, so it never draws thinner. */
const MIN_BAND = 3;

/**
 * Every set you have ever done of one exercise.
 *
 * A line chart could only show one number per session — usually the top set —
 * which throws away the shape of the session. `12×25, 12×25, 10×30` and
 * `10×30, 12×25, 12×25` are different workouts and a line draws them
 * identically. So: **one bar per set**, height by weight, grouped by day.
 *
 * ## A dropped set is one bar in bands
 *
 * When a set holds more than one weight, the bar is divided at each weight
 * rather than split into separate bars. The bar still stands at the heaviest
 * weight in the set — so the chart still reads "how heavy did this go" across
 * the whole history — and the divisions underneath say the set did not happen
 * at one load. The bottom band is the lightest part and the top band the
 * heaviest, which is also the order the bar itself is read in.
 *
 * Tapping a band names that part: its reps, at its weight. Tapping bands
 * rather than bars is the only way to ask about one piece of a set without
 * printing four numbers per bar and burying the chart.
 *
 * Three things make it readable without a legend. Reps sit above each bar, so
 * the two numbers that define a set are always together. A horizontal grid
 * behind the bars gives the heights a scale to be read against — bars floating
 * in space only support "taller than", never "how much". And the shades are a
 * ramp of one accent rather than separate hues, because the parts of a set are
 * one thing at two intensities, not two different series.
 *
 * Drawn with plain views rather than a chart library: none of the RN chart
 * libraries has a grouped-bar-with-per-bar-labels mode, let alone a banded
 * one, and they render their own horizontal ScrollView, which fights the
 * page's vertical one.
 */
export function SetBarChart({ sessions, height = 150, onSelectDay }: Props) {
  const styles = useStyles();

  /** `${dayIndex}:${setIndex}:${bandIndex}` of the band whose part is showing. */
  const [selected, setSelected] = useState<string | null>(null);

  const weights = sessions.flatMap((session) =>
    session.sets.flatMap((set) => set.map((part) => part.weightKg)));
  const peak = Math.max(...weights, 0);

  /*
    The scale tops out at a round number at or above the heaviest set, and
    every grid line lands on a multiple of one step. The label above the
    tallest bar is paid for in pixels (`LABEL_ROOM`), not in scale headroom —
    padding the ceiling as well is what used to push the axis onto figures
    like 53 and 27.
  */
  const ticks = setAxisTicks(peak, GRID_LINES);
  const ceiling = ticks[0];

  return (
    <View style={styles.wrap}>
      <View style={[styles.plot, { height }]}>
        {/* The grid does not scroll: a scale that slides is not a scale. */}
        <View style={styles.grid} pointerEvents="none">
          {ticks.map((tick, index) => (
            <View key={tick} style={styles.gridRow}>
              <Text style={styles.gridLabel}>{formatTick(tick)}</Text>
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
                {session.sets.map((set, setIndex) => (
                  <SetBar
                    key={`${dayIndex}:${setIndex}`}
                    parts={set}
                    ceiling={ceiling}
                    area={height}
                    selectedBand={
                      selected?.startsWith(`${dayIndex}:${setIndex}:`)
                        ? Number(selected.split(':')[2])
                        : null
                    }
                    delay={(dayIndex * 3 + setIndex) * GROW_STAGGER}
                    onSelectBand={(bandIndex) => {
                      const key = `${dayIndex}:${setIndex}:${bandIndex}`;
                      setSelected((current) => (current === key ? null : key));
                    }}
                  />
                ))}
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
        <Text style={styles.hint}>
          {sessions.some((session) => session.sets.some((set) => set.length > 1))
            ? 'Tap a band for that weight · a split bar is a dropped set'
            : 'Tap a bar for its weight · reps sit above'}
        </Text>
        <View style={styles.legendItem}>
          <View style={styles.swatch} />
          <Text style={styles.hint}>best</Text>
        </View>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ one set */

/**
 * One set, as one bar.
 *
 * The bar grows from the baseline on mount, staggered along the row, which is
 * what makes the chart read as being drawn rather than simply appearing.
 * Growth is one shared value for the whole stack, so the bands keep their
 * proportions the whole way up instead of racing each other.
 */
function SetBar({
  parts, ceiling, area, selectedBand, delay, onSelectBand,
}: {
  parts: SetBarPart[];
  ceiling: number;
  area: number;
  selectedBand: number | null;
  delay: number;
  onSelectBand: (bandIndex: number) => void;
}) {
  const styles = useStyles();

  const bands = toBands(parts, ceiling, area - LABEL_ROOM);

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

  const shown = selectedBand !== null ? bands[selectedBand] : undefined;

  return (
    <View style={styles.barColumn}>
      {shown ? (
        <Animated.View entering={FadeIn.duration(140)} style={styles.weightPill}>
          <Text style={styles.weightPillText}>
            {shown.part.reps}×{formatKg(shown.part.weightKg)}
          </Text>
        </Animated.View>
      ) : (
        /* Performed order, so a drop set reads `8+4` the way it was done. */
        <Text style={styles.reps}>
          {parts.map((part) => part.reps).join('+')}
        </Text>
      )}

      {/*
        Bottom band first in the array, so the column is laid out in reverse:
        the heaviest part sits at the top of the bar, where the bar ends.
      */}
      <View style={styles.barStack}>
        {bands.map((band, index) => (
          <Band
            key={index}
            band={band}
            grown={grown}
            shade={index}
            bandCount={bands.length}
            isTop={index === bands.length - 1}
            isSelected={selectedBand === index}
            onPress={() => onSelectBand(index)}
          />
        ))}
      </View>
    </View>
  );
}

/** One weight within a set. Its own Pressable, because it is its own answer. */
function Band({
  band, grown, shade, bandCount, isTop, isSelected, onPress,
}: {
  band: BandSpec;
  grown: { value: number };
  shade: number;
  bandCount: number;
  isTop: boolean;
  isSelected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();

  const bandStyle = useAnimatedStyle(() => ({
    height: band.height * grown.value,
    opacity: grown.value,
  }));

  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${band.part.reps} ${plural(band.part.reps, 'rep')} at ${formatKg(band.part.weightKg)}`}
    >
      <Animated.View
        style={[
          styles.band,
          bandStyle,
          shadeStyle(styles, shade, bandCount),
          /* Gold marks the all-time best, and only the part that earned it. */
          band.part.best && styles.bandBest,
          isSelected && styles.bandSelected,
          isTop && styles.bandTop,
          // A hairline under every band but the lowest, so the split is visible
          // even when two weights are close enough that the shades nearly meet.
          !isTop && styles.bandSeam,
        ]}
      />
    </Pressable>
  );
}

/* ----------------------------------------------------------------- geometry */

interface BandSpec {
  part: SetBarPart;
  /** Pixels this band occupies, i.e. its slice of the bar. */
  height: number;
}

/**
 * A set's parts as stacked bands, lightest at the bottom.
 *
 * Each band spans from the previous weight up to its own, so the bar's total
 * height is the heaviest part and the divisions land on the weights actually
 * used. The alternative — stacking the parts' full heights — would draw a
 * dropped set as *taller* than a straight set at the same top weight, which
 * says the opposite of what happened.
 *
 * Bands are laid out in column-reverse, so index 0 is the bottom one.
 */
function toBands(parts: SetBarPart[], ceiling: number, area: number): BandSpec[] {
  if (parts.length === 0 || ceiling <= 0) return [];

  const ascending = [...parts].sort((a, b) => a.weightKg - b.weightKg);
  let floor = 0;
  return ascending.map((part) => {
    const span = Math.max(0, part.weightKg - floor);
    floor = Math.max(floor, part.weightKg);
    /*
      Never thinner than `MIN_BAND`. Two parts at the same weight — or a
      bodyweight set, where every part is zero — would otherwise produce
      bands of no height: invisible, and impossible to tap for the reps they
      hold.
    */
    return { part, height: Math.max(MIN_BAND, (span / ceiling) * area) };
  });
}

/** How wide one day's group is, so the axis cell underneath lines up with it. */
function cellWidth(setCount: number): number {
  return setCount * BAR_WIDTH + Math.max(0, setCount - 1) * BAR_GAP;
}

/** Axis figures without a trailing `.0` — 2.5 stays, 20 does not become 20.0. */
function formatTick(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

/** 'YYYY-MM-DD' -> 'Aug 19'. */
function formatDateTick(date: string): string {
  return `${monthName(date)} ${Number(date.split('-')[2])}`;
}

/**
 * Which shade a band wears.
 *
 * A ramp of the one accent, darkest at the bottom, rather than separate hues.
 * The parts of a set are one thing at two intensities — reading them as two
 * series would put them in the same visual class as two different exercises.
 * Past three parts the top shade repeats; a four-way drop is rare enough that
 * inventing a fourth step would cost more contrast than it buys.
 */
function shadeStyle(
  styles: ReturnType<typeof useStyles>,
  shade: number,
  bandCount: number,
) {
  if (bandCount === 1) return styles.bandSolo;
  if (shade === 0) return styles.bandLow;
  if (shade === 1) return styles.bandMid;
  return styles.bandHigh;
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
  /* Reversed, so index 0 — the lightest part — is the band at the bottom. */
  barStack: { flexDirection: 'column-reverse' },
  band: { width: BAR_WIDTH },
  /* A rounded cap where the bar ends, square where it meets the baseline. */
  bandTop: {
    borderTopLeftRadius: BAR_WIDTH / 2,
    borderTopRightRadius: BAR_WIDTH / 2,
  },
  bandSeam: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.bg,
  },
  /* An undropped set keeps exactly the colour it always had. */
  bandSolo: { backgroundColor: t.colors.accentDeep },
  bandLow: { backgroundColor: t.colors.accentDeep },
  bandMid: { backgroundColor: t.colors.accent },
  bandHigh: { backgroundColor: t.colors.accentBright },
  bandBest: { backgroundColor: t.colors.gold },
  bandSelected: { backgroundColor: t.colors.accentBright },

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
