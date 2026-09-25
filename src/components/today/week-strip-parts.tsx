import { useEffect, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import type { Day, DayState } from '@/features/days';
import { dayNumber, todayKey } from '@/lib';
import { colors, makeStyles, springs, typography } from '@/theme';

/*
  The pieces of a week strip, shared by Today's `DayStrip` and the Cardio
  tab's week.

  Extracted rather than copied. The two strips differ in what a lit day means
  (anything logged, or a cardio session) and in what their arrows step (a day,
  or a week), and in nothing a user would see as a difference in kind — so the
  circle, its animations, the arrows and the frame are written once, and each
  strip decides only its meaning and its stepping.
*/

interface CircleProps {
  day: Day;
  initial: string;
  selected: boolean;
  interactive: boolean;
  onPress: () => void;
  /**
   * Drawn under a lit day. Today's strip passes its flame; the Cardio tab's
   * passes a shoe. Omit for none — the gold ring alone still says it.
   */
  mark?: ReactNode;
  /** What a lit day means, for the screen reader: "logged", "cardio session". */
  litLabel?: string;
}

/**
 * One day.
 *
 * **Three animations, each saying something different.** Selection springs the
 * circle up and washes it in, so tapping a date reads as the strip *moving* to
 * it rather than as the highlight teleporting. A press squashes it slightly
 * under the thumb, which is the only feedback available before the rest of the
 * screen reloads around the new day. And an unlit today pulses gently — a
 * "still time" cue that needs no notification.
 *
 * All three drive `transform` and `opacity` only, on the UI thread, so they
 * keep running while Today re-renders the day underneath them.
 *
 * The wash is a separate filled view whose opacity animates, rather than an
 * interpolated `backgroundColor`. Worklets capture what they close over, and
 * colour objects shipped to the UI thread are exactly what broke three
 * animations the last time the palette moved — see the note on the theme.
 */
export function DayCircle({
  day, initial, selected, interactive, onPress, mark, litLabel = 'logged',
}: CircleProps) {
  const styles = useWeekStripStyles();

  const logged = day.state === 'completed';
  const isToday = day.date === todayKey();
  const future = day.state === 'future';

  const chosen = useSharedValue(selected ? 1 : 0);
  const press = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    chosen.value = withSpring(selected ? 1 : 0, springs.lively);
  }, [selected, chosen]);

  useEffect(() => {
    if (!isToday || logged) {
      pulse.value = withTiming(0, { duration: 200 });
      return;
    }
    pulse.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [isToday, logged, pulse]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{
      scale: (1 + chosen.value * 0.14 + pulse.value * 0.06) * (1 - press.value * 0.12),
    }],
  }));

  const washStyle = useAnimatedStyle(() => ({ opacity: chosen.value }));

  const borderColor = isToday
    ? colors.today
    : logged
      ? colors.gold
      : colors.divider;
  const borderWidth = isToday ? 2.5 : logged ? 2 : 1;
  const numberColor = logged
    ? colors.gold
    : isToday
      ? colors.today
      : future
        ? colors.textSecondary
        : colors.textMuted;

  return (
    <Pressable
      onPress={interactive ? onPress : undefined}
      onPressIn={() => { press.value = withSpring(1, springs.snap); }}
      onPressOut={() => { press.value = withSpring(0, springs.lively); }}
      style={styles.cell}
      accessibilityRole="button"
      accessibilityLabel={`${day.date}, ${describe(day.state, isToday, litLabel)}`}
      accessibilityState={{ disabled: !interactive, selected }}
    >
      <Text style={[styles.initial, future && styles.dim]}>{initial}</Text>

      <Animated.View
        style={[
          styles.circle,
          { borderColor, borderWidth },
          future && styles.future,
          circleStyle,
        ]}
      >
        <Animated.View style={[styles.wash, washStyle]} pointerEvents="none" />
        <Text style={[styles.number, { color: numberColor }, future && styles.dim]}>
          {dayNumber(day.date)}
        </Text>
      </Animated.View>

      {/* A small flame under a logged day, so the streak still reads as fire
          without the fill that used to swallow the date. */}
      {logged && mark ? mark : <View style={styles.flamePlaceholder} />}
    </Pressable>
  );
}

function describe(state: DayState, isToday: boolean, litLabel: string): string {
  const today = isToday ? 'today, ' : '';
  switch (state) {
    case 'completed': return `${today}${litLabel}`;
    case 'today-empty': return 'today, nothing logged yet';
    case 'past-empty': return `${today}nothing logged`;
    case 'future': return 'in the future';
  }
}

export function StripStep({
  direction, onPress, disabled, label,
}: {
  direction: -1 | 1;
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  const styles = useWeekStripStyles();

  const Icon = direction === -1 ? CaretLeftIcon : CaretRightIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.step, disabled && styles.stepDisabled]}
    >
      <Icon size={15} color={colors.textSecondary} />
    </Pressable>
  );
}

export const useWeekStripStyles = makeStyles((t) => ({
  wrap: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    gap: t.spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { ...typography.row, fontWeight: '500', color: t.colors.text },
  step: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  stepDisabled: { opacity: 0.3 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { alignItems: 'center', gap: 4, flex: 1 },
  initial: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  circle: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
  },
  /* Its own layer, so selection animates opacity rather than a colour. */
  wash: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: t.colors.selectedWash,
  },
  // Future days are dimmer than the rest, but still readable — a date you
  // cannot make out is no use for planning ahead.
  future: { opacity: 0.7 },
  number: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  // Keeps every cell the same height whether or not it carries a flame.
  flamePlaceholder: { height: 9 },
  dim: { opacity: 0.85 },
  jump: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.today + '55',
  },
  jumpLabel: { ...typography.label, color: t.colors.today, fontWeight: '500' },
}));
