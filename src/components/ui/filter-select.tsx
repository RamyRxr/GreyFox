import { useEffect, useState } from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { CaretDownIcon } from 'phosphor-react-native';

import { Chip } from './chip';
import { colors, makeStyles, motion } from '@/theme';

export interface FilterOption {
  key: string;
  /** What the option says in the open list — "All", "Chest". */
  label: string;
  /**
   * What the closed control says once this is chosen, when that should differ
   * from `label`. "All" alone, underlined in the middle of a window, does not
   * say all *of what*; "All groups" does.
   */
  title?: string;
}

interface Props {
  options: readonly FilterOption[];
  /** The chosen option's key. One that is not in `options` reads as the first. */
  value: string;
  onChange: (key: string) => void;
  /** What the control is for, read before the choice — "Filter by muscle group". */
  accessibilityLabel: string;
}

/** Opening and closing: decelerating, so the panel arrives rather than stops. */
const OPEN_TIMING = { duration: motion.normal, easing: Easing.out(Easing.cubic) };

/**
 * One choice from a short list, as an underlined line of text that opens.
 *
 * **Text, not a row of chips, while closed.** A filter is set once and then
 * forgotten while you look through what it left, so it should cost one line
 * of the window rather than a wrapping block of options above the list you
 * came for. The underline says it can be pressed; the caret says it opens.
 *
 * Open, the options slide down under it and fade in, and the list below moves
 * with them. Choosing one closes it again with the choice now as its text.
 * Pressing the text again closes it unchanged.
 *
 * **Why the panel animates its own height rather than using `AutoHeight`.**
 * `AutoHeight` locks its box to the first height it measures, applied from a
 * shared value on the next render. Inside a window that is still opening, that
 * first write could be lost and leave the box at zero — and since every later
 * measurement matched, nothing ever corrected it: the whole control simply
 * was not there the first time the picker opened. Here the closed state is
 * zero from the start, the trigger is never inside the animated box, and the
 * only measurement is of the options, which can only ever make the panel
 * taller than nothing.
 */
export function FilterSelect({ options, value, onChange, accessibilityLabel }: Props) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  /* The options' natural height, measured while they sit out of flow. */
  const [contentHeight, setContentHeight] = useState(0);

  /* 0 closed, 1 open. Drives the height, the fade and the caret together. */
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(open ? 1 : 0, OPEN_TIMING);
  }, [open, progress]);

  const panel = useAnimatedStyle(() => ({
    height: contentHeight * progress.value,
    opacity: progress.value,
  }), [contentHeight]);
  const caret = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 180}deg` }] }));

  const measure = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    // Sub-pixel reflows are not changes worth a re-render.
    setContentHeight((previous) => (Math.abs(previous - next) < 0.5 ? previous : next));
  };

  const current = options.find((option) => option.key === value) ?? options[0];
  if (!current) return null;
  const shown = current.title ?? current.label;

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => setOpen(!open)}
        hitSlop={8}
        style={styles.trigger}
        accessibilityRole="button"
        accessibilityLabel={`${accessibilityLabel}: ${shown}`}
        accessibilityState={{ expanded: open }}
      >
        <View style={styles.underline}>
          <Text style={styles.triggerText} numberOfLines={1}>{shown}</Text>
        </View>
        <Animated.View style={caret}>
          <CaretDownIcon size={12} color={colors.accent} weight="bold" />
        </Animated.View>
      </Pressable>

      {/*
        Mounted while closed, so its height is known before it is needed —
        but out of reach: no touches, and hidden from a screen reader, which
        would otherwise read thirteen invisible options.
      */}
      <Animated.View
        style={[styles.panel, panel]}
        pointerEvents={open ? 'auto' : 'none'}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      >
        <View style={styles.options} onLayout={measure}>
          {options.map((option) => (
            <Chip
              key={option.key}
              label={option.label}
              selected={option.key === current.key}
              onPress={() => {
                if (option.key !== current.key) onChange(option.key);
                setOpen(false);
              }}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { alignItems: 'stretch' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 5,
    paddingVertical: t.spacing.xs,
    paddingHorizontal: t.spacing.sm,
  },
  /* The line under the text is a border rather than `textDecorationLine`, so it
     sits a little clear of the descenders and takes the accent at a set weight. */
  underline: {
    borderBottomWidth: 1.5,
    borderBottomColor: t.colors.accent,
    paddingBottom: 2,
  },
  triggerText: { fontSize: 13.5, fontWeight: '600', color: t.colors.accent },
  /* Clipped, so the options are revealed by the height rather than spilling. */
  panel: { overflow: 'hidden' },
  /* Out of flow, so it measures at its natural height whatever the panel's is. */
  options: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.xs,
  },
}));
