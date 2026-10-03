import { useEffect, useRef, useState } from 'react';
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
const GROUP_GAP = 18;
/** Width of the left gutter the y-axis labels sit in — the Graphs charts' gutter. */
const AXIS_WIDTH = 34;
/** Horizontal rules, including the baseline — so four intervals. */
const GRID_LINES = 5;
/** Stagger between neighbouring bars growing in, in ms. */
const GROW_STAGGER = 35;
/**
 * Room above the tallest bar for the reps that sit on it: a 16pt line of
 * caption plus the 3pt gap under it, and a point of air so it never touches
 * the top of the plot.
 */
const LABEL_ROOM = 20;
/** Height of the strip under the baseline that carries the dates. */
const DATE_ROW = 22;
/** A band this short would be untappable, so it never draws thinner. */
const MIN_BAND = 3;
/** The rounded end of a bar. Square where it meets the baseline. */
const BAR_RADIUS = 4;
/** How far the weight label may reach past either side of its bar. Wider than any label. */
const LABEL_REACH = 60;
/** Air between the y axis and the first day, and after the last. */
const TRACK_PAD = 10;

/** Which way a bar's weight label may spread without leaving the chart. */
type LabelEdge = 'start' | 'end' | null;

/**
 * Every set you have ever done of one exercise.
 *
 * A line chart could only show one number per session — usually the top set —
 * which throws away the shape of the session. `12×25, 12×25, 10×30` and
 * `10×30, 12×25, 12×25` are different workouts and a line draws them
 * identically. So: **one bar per set**, height by weight, grouped by day.
 *
 * ## One scale, shared by the bars and the rules
 *
 * The bars stand in the plot *under* a strip reserved for the reps above
 * them. The rules used to be spaced over the whole plot, strip included,
 * while the bars were scaled to the plot minus the strip — so the two
 * disagreed, and a 62.5 kg bar stood below the 60 kg rule. Both now go
 * through `yOf`, which is the only place a weight becomes a height.
 *
 * ## The days scroll; the scale does not
 *
 * Bars and their dates are one row in one scroll view, so swiping the history
 * moves each date with its own bars. They used to be two scroll views, the
 * dates' one locked, and a swipe left every date under the wrong day. The y
 * axis and its rules sit outside the scroll view: a scale that slides is not
 * a scale.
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
 * Tapping a band names that part — `7 × 60 kg` — in a label laid **over** the
 * reps rather than in their place. In their place it was wider than the bar
 * and pushed every bar beside it sideways; over them, nothing moves.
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
  const scroller = useRef<ScrollView>(null);
  /*
    Newest sessions sit on the right, so the chart opens there — once.

    It used to scroll from a callback ref, which React calls again whenever
    the ref function is a new one: on every render. Tapping a bar re-renders,
    so reading an old session threw you back to the newest one mid-tap.
  */
  const openedAtEnd = useRef(false);

  const weights = sessions.flatMap((session) =>
    session.sets.flatMap((set) => set.map((part) => part.weightKg)));
  const peak = Math.max(...weights, 0);

  /*
    The scale tops out at a round number at or above the heaviest set, and
    every rule lands on a multiple of one step. The label above the tallest
    bar is paid for in pixels (`LABEL_ROOM`), not in scale headroom — padding
    the ceiling as well is what used to push the axis onto figures like 53.
  */
  const ticks = setAxisTicks(peak, GRID_LINES);
  const ceiling = ticks[0];
  const barArea = height - LABEL_ROOM;
  /** Distance from the top of the plot to a weight. The one weight-to-pixels rule. */
  const yOf = (weightKg: number) =>
    ceiling > 0 ? LABEL_ROOM + barArea * (1 - weightKg / ceiling) : height;

  const [selectedDay, selectedSet, selectedBandIndex] = selected === null
    ? [null, null, null]
    : selected.split(':').map(Number);
  const lastDay = sessions.length - 1;

  return (
    <View style={styles.wrap}>
      <View style={styles.chart}>
        {/* The gutter: one number per rule, right-aligned against the axis. */}
        <View style={[styles.gutter, { height }]} pointerEvents="none">
          {ticks.map((tick) => (
            <Text key={tick} style={[styles.tickLabel, { top: yOf(tick) - 8 }]}>
              {formatTick(tick)}
            </Text>
          ))}
        </View>

        <View style={styles.plot}>
          {/*
            The rules, behind the bars and outside the scroll view. Quiet
            hairlines with a solid baseline and a y axis — the same three the
            Graphs charts draw, so a reading here is read the same way.
          */}
          <View style={[styles.rules, { height }]} pointerEvents="none">
            {ticks.map((tick, index) => (
              <View
                key={tick}
                style={[
                  styles.rule,
                  index === ticks.length - 1 && styles.baseline,
                  { top: yOf(tick) },
                ]}
              />
            ))}
            <View style={[styles.yAxis, { top: yOf(ceiling) - 5, height: barArea + 5 }]} />
          </View>

          <ScrollView
            ref={scroller}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.track}
            onContentSizeChange={() => {
              if (openedAtEnd.current) return;
              openedAtEnd.current = true;
              scroller.current?.scrollToEnd({ animated: false });
            }}
          >
            {sessions.map((session, dayIndex) => {
              const dayHasSelection = selectedDay === dayIndex;
              const setCount = session.sets.length;
              return (
                <View
                  key={session.date}
                  // Above its neighbours while it holds the open label, so the
                  // label is drawn over their reps rather than under them.
                  style={[styles.day, dayHasSelection && styles.raised]}
                >
                  <View style={[styles.bars, { height }]}>
                    {session.sets.map((set, setIndex) => {
                      const isSelected = dayHasSelection && selectedSet === setIndex;
                      const edge: LabelEdge =
                        dayIndex === 0 && setIndex === 0 ? 'start'
                          : dayIndex === lastDay && setIndex === setCount - 1 ? 'end'
                            : null;
                      return (
                        <SetBar
                          key={`${dayIndex}:${setIndex}`}
                          parts={set}
                          ceiling={ceiling}
                          area={barArea}
                          selectedBand={isSelected ? selectedBandIndex : null}
                          dimmed={selected !== null && !isSelected}
                          edge={edge}
                          delay={(dayIndex * 3 + setIndex) * GROW_STAGGER}
                          onSelectBand={(bandIndex) => {
                            const key = `${dayIndex}:${setIndex}:${bandIndex}`;
                            setSelected((current) => (current === key ? null : key));
                          }}
                        />
                      );
                    })}
                  </View>

                  {/* The date, under its own bars — it scrolls with them. */}
                  <Pressable
                    style={styles.dateCell}
                    onPress={onSelectDay ? () => onSelectDay(session.date) : undefined}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    accessibilityRole={onSelectDay ? 'button' : undefined}
                    accessibilityLabel={onSelectDay ? `Open ${formatDateTick(session.date)}` : undefined}
                  >
                    <Text
                      style={[styles.dateLabel, dayHasSelection && styles.dateLabelActive]}
                      numberOfLines={1}
                    >
                      {formatDateTick(session.date)}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.hint}>
          {sessions.some((session) => session.sets.some((set) => set.length > 1))
            ? 'Tap a band for its weight · a split bar is a dropped set'
            : onSelectDay
              ? 'Tap a bar for its weight · a date opens that day'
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
 * One set, as one bar, with its reps above it.
 *
 * The bar grows from the baseline on mount, staggered along the row, which is
 * what makes the chart read as being drawn rather than simply appearing.
 * Growth is one shared value for the whole stack, so the bands keep their
 * proportions the whole way up instead of racing each other.
 */
function SetBar({
  parts, ceiling, area, selectedBand, dimmed, edge, delay, onSelectBand,
}: {
  parts: SetBarPart[];
  ceiling: number;
  area: number;
  selectedBand: number | null;
  /** Another bar is being read, so this one steps back. */
  dimmed: boolean;
  edge: LabelEdge;
  delay: number;
  onSelectBand: (bandIndex: number) => void;
}) {
  const styles = useStyles();

  const bands = toBands(parts, ceiling, area);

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
    <View style={[styles.barColumn, shown && styles.raised]}>
      {/*
        Always laid out, even while the label covers it: the reps hold the
        column's shape, so opening the label cannot move anything.
        Performed order, so a drop set reads `8+4` the way it was done.
      */}
      <Text style={[styles.reps, shown && styles.repsHidden, dimmed && styles.dimmed]}>
        {parts.map((part) => part.reps).join('+')}
      </Text>

      {shown ? (
        /*
          Over the reps, wider than the bar, and out of the layout. Centred on
          the bar — except at either end of the history, where it opens inward
          so the scroll view's edge does not cut it off.
        */
        <View
          style={[
            styles.labelLane,
            edge === 'start' && styles.labelLaneStart,
            edge === 'end' && styles.labelLaneEnd,
          ]}
          pointerEvents="none"
        >
          <Animated.View entering={FadeIn.duration(140)} style={styles.weightPill}>
            <Text style={styles.weightPillText} numberOfLines={1}>
              {shown.part.reps} × {formatKg(shown.part.weightKg)}
            </Text>
          </Animated.View>
        </View>
      ) : null}

      {/*
        Bottom band first in the array, so the column is laid out in reverse:
        the heaviest part sits at the top of the bar, where the bar ends.
      */}
      <View style={[styles.barStack, dimmed && styles.dimmed]}>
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
 * `area` is the height a bar at the ceiling reaches — the same span `yOf`
 * maps the rules onto, which is what keeps the two in agreement.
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
  chart: { flexDirection: 'row', paddingRight: t.spacing.lg },

  /* --- y axis --- */
  gutter: { width: AXIS_WIDTH },
  tickLabel: {
    position: 'absolute',
    right: 7,
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  plot: { flex: 1 },
  rules: { position: 'absolute', top: 0, left: 0, right: 0 },
  rule: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: t.chart.grid,
    opacity: 0.6,
  },
  /* The baseline is the axis bars stand on, so it reads solid. */
  baseline: { height: 1, opacity: 1, backgroundColor: t.colors.divider },
  /* Without it the numbers float beside the plot rather than measuring it. */
  yAxis: { position: 'absolute', left: 0, width: 1, backgroundColor: t.colors.divider },

  /* --- days --- */
  track: { gap: GROUP_GAP, paddingHorizontal: TRACK_PAD },
  day: { alignItems: 'center' },
  /* Drawn over its siblings while it holds the open weight label. */
  raised: { zIndex: 2 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: BAR_GAP },
  barColumn: { alignItems: 'center', gap: 3 },
  /* Reversed, so index 0 — the lightest part — is the band at the bottom. */
  barStack: { flexDirection: 'column-reverse' },
  band: { width: BAR_WIDTH },
  /* A rounded cap where the bar ends, square where it meets the baseline. */
  bandTop: {
    borderTopLeftRadius: BAR_RADIUS,
    borderTopRightRadius: BAR_RADIUS,
  },
  bandSeam: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.surface,
  },
  /* An undropped set keeps exactly the colour it always had. */
  bandSolo: { backgroundColor: t.colors.accentDeep },
  bandLow: { backgroundColor: t.colors.accentDeep },
  bandMid: { backgroundColor: t.colors.accent },
  bandHigh: { backgroundColor: t.colors.accentBright },
  bandBest: { backgroundColor: t.colors.gold },
  bandSelected: { backgroundColor: t.colors.accentBright },
  /* The other bars, while one is being read — as the Graphs charts do it. */
  dimmed: { opacity: 0.45 },

  reps: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  repsHidden: { opacity: 0 },
  /*
    A lane far wider than the bar, that the label sits in. It is positioned,
    so it takes no room, and the label aligns itself inside it.

    **Both edges are always pinned.** An absolute view pinned on one side only
    is capped at its parent's width — here, the 16pt bar — so the label at
    either end of the history shrank to a single character. At an end the
    lane keeps its edge on the bar and reaches inward instead.
  */
  labelLane: {
    position: 'absolute',
    top: -2,
    left: -LABEL_REACH,
    right: -LABEL_REACH,
    alignItems: 'center',
  },
  labelLaneStart: { left: 0, right: -2 * LABEL_REACH, alignItems: 'flex-start' },
  labelLaneEnd: { left: -2 * LABEL_REACH, right: 0, alignItems: 'flex-end' },
  weightPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.accent,
  },
  weightPillText: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: t.colors.onAccent,
    fontVariant: ['tabular-nums'],
  },

  /* --- x axis --- */
  dateCell: { height: DATE_ROW, justifyContent: 'center' },
  dateLabel: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  dateLabelActive: { color: t.colors.text, fontWeight: '700' },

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
