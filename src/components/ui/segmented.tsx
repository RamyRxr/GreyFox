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
 * The indicator is one view that travels, and it is positioned from **measured**
 * segment layout rather than from `width / options.length`. The segments are
 * laid out by flex with padding and gaps around them, so any arithmetic here
 * would be a second opinion about where they are — and it would be wrong in
 * exactly the case that matters, the narrow `full` row where a pixel of drift
 * is visible against the segment's own edge.
 */
export function Segmented<T extends string>({ options, value, onChange, full }: Props<T>) {
  const styles = useStyles();

  const [cells, setCells] = useState<Cell[]>([]);
  const index = Math.max(0, options.indexOf(value));
  const target = cells[index];

  const x = useSharedValue(0);
  const width = useSharedValue(0);
  /*
    First placement is instant, every later one springs.

    Springing from zero on mount would send the indicator sliding in from the
    left edge on every screen that mounts one, which reads as something
    loading rather than as a control that is simply already set.
  */
  const placed = useSharedValue(false);

  useEffect(() => {
    if (!target) return;
    if (placed.value) {
      x.value = withSpring(target.x, springs.snap);
      width.value = withSpring(target.width, springs.snap);
      return;
    }
    placed.value = true;
    x.value = target.x;
    width.value = target.width;
  }, [target, x, width, placed]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
    width: width.value,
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
    <View style={[styles.wrap, full && styles.wrapFull]}>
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
            <Text style={[styles.label, selected && styles.selectedLabel]}>
              {option[0].toUpperCase() + option.slice(1)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: {
    flexDirection: 'row',
    gap: 2,
    padding: 2,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    alignSelf: 'flex-start',
  },
  segment: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: 6 },
  wrapFull: { alignSelf: 'stretch' },
  segmentFull: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  /*
    Absolutely placed and inset from the row's padding, so it lands exactly on
    the segment it was measured from rather than on the padded box around it.
  */
  indicator: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 0,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: t.colors.accent,
    backgroundColor: t.colors.accentMuted,
  },
  label: { ...typography.label, color: t.colors.textMuted },
  selectedLabel: { color: t.colors.accent },
}));
