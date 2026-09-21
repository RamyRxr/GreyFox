import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import {
  ArrowUUpLeftIcon, CaretLeftIcon, CaretRightIcon, FireIcon,
} from 'phosphor-react-native';

import { SwipeDeck } from '../ui/swipe-deck';
import { useWeek, type Day, type DayState } from '@/features/days';
import { useSettings } from '@/features/settings';
import { addDays, dayNumber, formatFullDate, todayKey, weekdayInitials } from '@/lib';
import { colors, makeStyles, springs, typography } from '@/theme';
import type { DateKey } from '@/types';

interface Props {
  /** The day currently being shown. The strip anchors its week on this. */
  selected: DateKey;
  onSelectDay: (date: DateKey) => void;
  /**
   * Allow selecting days after today, so one can be prepared in advance.
   *
   * They still render dim: a circle only earns its gold ring once that day has
   * arrived and something has been logged, which is what keeps the streak
   * honest.
   */
  allowFuture?: boolean;
}

/**
 * The day strip: a full date, arrows, seven circles, and a way home.
 *
 * One component, used both on Today and as the day picker on day-details.
 *
 * **The circles read on three independent axes**, which is why none of them
 * uses a solid fill any more — a filled circle hid the date, and a day has to
 * say which number it is before it says anything else:
 *
 *   logged      thick gold ring, gold number
 *   today       blue ring, always, whether or not it is the one being viewed
 *   selected    a pale wash inside, light enough to keep the number legible
 *
 * They stack. The current day, logged and being viewed, is a blue ring around
 * a washed circle with a gold number — three facts, no ambiguity, nothing
 * obscured.
 */
export function DayStrip({ selected, onSelectDay, allowFuture }: Props) {
  const styles = useStyles();

  const settings = useSettings();
  const initials = weekdayInitials(settings.startOfWeek);

  /*
    Three weeks, not one.

    The strip can be dragged sideways, and a drag has to show where it is going
    while the finger is still down — so the weeks either side are built up
    front rather than fetched when the gesture commits. Three unconditional
    hook calls, because hooks cannot be called from inside the render callback
    the deck hands back.
  */
  const previousWeek = useWeek(addDays(selected, -7), settings.startOfWeek);
  const currentWeek = useWeek(selected, settings.startOfWeek);
  const nextWeek = useWeek(addDays(selected, 7), settings.startOfWeek);

  const isToday = selected === todayKey();
  const canGoForward = allowFuture || selected < todayKey();

  /*
    A week at a time, keeping the weekday.

    Swiping moves seven days rather than one, so Wednesday stays Wednesday and
    the circle under your thumb is the same slot in the next week. Stepping a
    single day is what the arrows above are for; doing both with one gesture
    would make the strip drift a day every time you browsed.
  */
  const stepWeek = (direction: -1 | 1) => onSelectDay(addDays(selected, direction * 7));

  const weekFor = (offset: -1 | 0 | 1) =>
    offset === -1 ? previousWeek : offset === 1 ? nextWeek : currentWeek;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Step
          direction={-1}
          onPress={() => onSelectDay(addDays(selected, -1))}
          label="Previous day"
        />

        {/*
          Keyed on the day, so changing it remounts and fades. Without it the
          one piece of text that says which day you are on was the only part
          of the strip that changed with no transition at all.
        */}
        <Animated.Text
          key={selected}
          entering={FadeIn.duration(190)}
          style={styles.date}
        >
          {formatFullDate(selected)}
        </Animated.Text>

        <Step
          direction={1}
          disabled={!canGoForward}
          onPress={() => onSelectDay(addDays(selected, 1))}
          label="Next day"
        />
      </View>

      <SwipeDeck
        page={currentWeek[0].date}
        onStep={stepWeek}
        canGoForward={canGoForward}
        renderPage={(offset) => (
          <View style={styles.row}>
            {weekFor(offset).map((day, index) => (
              <DayCircle
                key={day.date}
                day={day}
                initial={initials[index]}
                selected={day.date === selected}
                interactive={allowFuture || day.state !== 'future'}
                onPress={() => onSelectDay(day.date)}
              />
            ))}
          </View>
        )}
      />

      {/*
        A real button rather than a small link. Wandering off the current day
        is easy and getting back was a nine-pixel tap target, so it is the one
        affordance in the strip that earns a border.
      */}
      {!isToday ? (
        <Pressable
          style={styles.jump}
          onPress={() => onSelectDay(todayKey())}
          accessibilityRole="button"
          accessibilityLabel="Jump to today"
        >
          <ArrowUUpLeftIcon size={13} color={colors.today} />
          <Text style={styles.jumpLabel}>Jump to today</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

interface CircleProps {
  day: Day;
  initial: string;
  selected: boolean;
  interactive: boolean;
  onPress: () => void;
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
function DayCircle({ day, initial, selected, interactive, onPress }: CircleProps) {
  const styles = useStyles();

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
      accessibilityLabel={`${day.date}, ${describe(day.state, isToday)}`}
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
      {logged ? (
        <FireIcon size={9} color={colors.gold} weight="fill" />
      ) : (
        <View style={styles.flamePlaceholder} />
      )}
    </Pressable>
  );
}

function describe(state: DayState, isToday: boolean): string {
  const today = isToday ? 'today, ' : '';
  switch (state) {
    case 'completed': return `${today}logged`;
    case 'today-empty': return 'today, nothing logged yet';
    case 'past-empty': return `${today}nothing logged`;
    case 'future': return 'in the future';
  }
}

function Step({
  direction, onPress, disabled, label,
}: {
  direction: -1 | 1;
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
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
