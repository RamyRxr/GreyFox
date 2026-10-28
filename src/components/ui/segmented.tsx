import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle, useSharedValue, withSpring,
} from 'react-native-reanimated';

import { makeStyles, springs, typography } from '@/theme';

interface Props<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  /**
   * Stretch to fill the row.
   *
   * The stats screens use this: the control moved out of the cramped header
   * into its own row below the title, which gives each option a real tap
   * target instead of a 30px sliver.
   */
  full?: boolean;
  /**
   * What each option says, when that is not the value itself.
   *
   * The value is what gets stored — `'dark'`, `'monday'` — and stays the same
   * in every language; the label is what is read. Without it the value is
   * shown, capitalised, which is only right in English.
   */
  labels?: Readonly<Record<T, string>>;
}

/** Where one segment sits, measured rather than assumed. */
interface Cell {
  x: number;
  width: number;
}

/**
 * Week / Month / Year style switch. Generic so it works for any string union.
 *
 * **The selection slides.** It used to be a border that appeared on whichever
 * segment was chosen and vanished from the last one — so switching from Week
 * to Year read as two separate events rather than as one movement, and on the
 * Home screen, where the charts underneath redraw at the same moment, there
 * was nothing to connect the tap to what changed.
 *
 * **It is a solid pill.** The chosen segment used to be an outline over a 16%
 * tint of the accent — on the inset track that was a faint box around one
 * word, and the control read as four labels rather than a switch with one
 * position set. A filled accent pill with the label set on it in bold is the
 * strongest "this one" the palette has, and it is the same "chosen" the
 * Cardio tab's activity chips wear.
 *
 * The indicator is one view that travels, and it is positioned from **measured**
 * segment layout rather than from `width / options.length`. The segments are
 * laid out by flex with padding and gaps around them, so any arithmetic here
 * would be a second opinion about where they are — and it would be wrong in
 * exactly the case that matters, the narrow `full` row where a pixel of drift
 * is visible against the segment's own edge.
 */
export function Segmented<T extends string>({
  options, value, onChange, full, labels,
}: Props<T>) {
  const styles = useStyles();

  const [cells, setCells] = useState<Cell[]>([]);
  const index = Math.max(0, options.indexOf(value));
  const target = cells[index];

  /*
    `-1` means "never placed". The first target is taken instantly and every
    later one springs.

    **This is why the control used to flash a sliver down its left edge.** The
    values started at zero and were placed from an effect, so the frame in
    which the indicator first rendered was drawn *before* that effect ran — a
    box of no width at x = 0, which is exactly a thin coloured border on the
    left, corrected a tick later. It read as the page loading badly.

    A zero width now draws nothing at all, so that frame is invisible rather
    than wrong, and nothing animates on mount: a control that is simply
    already set should not appear to slide into position.
  */
  const x = useSharedValue(-1);
  const width = useSharedValue(0);

  useEffect(() => {
    if (!target) return;
    const first = x.value < 0;
    x.value = first ? target.x : withSpring(target.x, springs.snap);
    width.value = first ? target.width : withSpring(target.width, springs.snap);
  }, [target, x, width]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
    width: width.value,
    opacity: width.value > 0 ? 1 : 0,
  }));

  const measure = (at: number, cell: Cell) =>
    setCells((current) => {
      const existing = current[at];
      if (existing && existing.x === cell.x && existing.width === cell.width) return current;
      const next = [...current];
      next[at] = cell;
      return next;
    });

  return (
    /*
      The edge lives on a frame around the track, not on the track itself.

      **The control needed an outline**: only the selected segment was drawn,
      so the other three were unmarked text and the thing did not read as a
      switch with four positions at all. The track is `inset`, which sits
      about five points of L* off the page at the light end of the ramp —
      a real step between two adjacent blocks, and not enough to draw a box.

      It is a separate view rather than a `borderWidth` on `wrap` because the
      indicator below is absolutely positioned and travels to an `x` measured
      from the segments by `onLayout`. A border on their shared parent moves
      those two by different amounts — an absolute child is placed from the
      padding box, a flow child's reported `x` includes the border — so the
      pill would sit a pixel off its segment on every screen that uses this.
      A frame leaves the track's interior coordinates exactly as they were.
    */
    <View style={[styles.frame, full && styles.frameFull]}>
      <View style={styles.wrap}>
        {/* Behind the labels, so the text is never dimmed by the fill. */}
        {target ? (
          <Animated.View style={[styles.indicator, indicatorStyle]} pointerEvents="none" />
        ) : null}

        {options.map((option, at) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              onLayout={(event) => {
                const { x: left, width: cellWidth } = event.nativeEvent.layout;
                measure(at, { x: left, width: cellWidth });
              }}
              style={[styles.segment, full && styles.segmentFull]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text
                style={[styles.label, full && styles.labelFull, selected && styles.selectedLabel]}
                numberOfLines={1}
              >
                {labels ? labels[option] : option[0].toUpperCase() + option.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  /* Carries the outline; sized to the track inside it. */
  frame: {
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.divider,
    alignSelf: 'flex-start',
  },
  frameFull: { alignSelf: 'stretch' },
  /*
    Untouched geometry: no border, same padding as before, so the measured
    segment positions and the indicator still share one origin. The radius is
    one point tighter than the frame's so the fill does not bleed past the
    outline at the corners.
  */
  wrap: {
    flexDirection: 'row',
    gap: 2,
    padding: 3,
    borderRadius: t.radius.md - 1,
    backgroundColor: t.colors.inset,
  },
  segment: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: t.radius.sm },
  segmentFull: { flex: 1, alignItems: 'center', paddingVertical: 9 },
  /*
    Absolutely placed and inset from the row's padding, so it lands exactly on
    the segment it was measured from rather than on the padded box around it.
  */
  indicator: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 0,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.accent,
  },
  /* The unchosen options are readable, not greyed out — they are choices, not disabled. */
  label: { ...typography.label, fontWeight: '500', color: t.colors.textSecondary },
  labelFull: { fontSize: 14 },
  selectedLabel: { color: t.colors.onAccent, fontWeight: '700' },
}));
