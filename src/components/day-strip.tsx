import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon, CaretRightIcon, FireIcon } from 'phosphor-react-native';

import { useWeek, type Day, type DayState } from '@/features/days';
import { useSettings } from '@/features/settings';
import { addDays, dayNumber, formatFullDate, todayKey, weekdayInitials } from '@/lib';
import { colors, motion, radius, spacing, typography } from '@/theme';
import type { DateKey } from '@/types';

interface Props {
  /** The day currently being shown. The strip anchors its week on this. */
  selected: DateKey;
  onSelectDay: (date: DateKey) => void;
  /**
   * Allow selecting days after today, so one can be prepared in advance.
   *
   * They still render dim and still cannot light up: a circle only fills once
   * that day has arrived and something has been logged, which is what keeps
   * the streak honest.
   */
  allowFuture?: boolean;
}

/**
 * The day strip: a full date, arrows, and seven circles.
 *
 * One component, used both on Today and as the day picker on day-details. The
 * prototype had two different day-selector patterns; making them the same
 * thing means the streak's visual logic is reinforced wherever days appear.
 *
 * The label names the **selected** day in full rather than the week's range —
 * "Wednesday, August 18" is what you want to read after tapping the 18th, and
 * a range never changes as you move within it.
 *
 * The arrows step one day. The week follows automatically, because the strip
 * anchors on the selection: crossing Sunday simply slides the row along. Real
 * horizontal swiping is deliberately left out — a `ScrollView` inside a
 * vertical one fights the parent's gesture on Android, and two arrows are more
 * reliable than a gesture that only works half the time.
 */
export function DayStrip({ selected, onSelectDay, allowFuture }: Props) {
  const settings = useSettings();
  const days = useWeek(selected, settings.startOfWeek);
  const initials = weekdayInitials(settings.startOfWeek);

  const isToday = selected === todayKey();
  const canGoForward = allowFuture || selected < todayKey();

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Step
          direction={-1}
          onPress={() => onSelectDay(addDays(selected, -1))}
          label="Previous day"
        />

        <View style={styles.label}>
          <Text style={styles.date}>{formatFullDate(selected)}</Text>
          {!isToday ? (
            <Pressable
              onPress={() => onSelectDay(todayKey())}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.jump}>Back to today</Text>
            </Pressable>
          ) : null}
        </View>

        <Step
          direction={1}
          disabled={!canGoForward}
          onPress={() => onSelectDay(addDays(selected, 1))}
          label="Next day"
        />
      </View>

      <View style={styles.row}>
        {days.map((day, index) => (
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

function DayCircle({ day, initial, selected, interactive, onPress }: CircleProps) {
  const lit = day.state === 'completed';
  const isToday = day.state === 'today-empty';
  const future = day.state === 'future';

  // The flame sweeps up from the bottom when a day first lights, like a match
  // catching, rather than snapping on.
  const fill = useRef(new Animated.Value(lit ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(fill, {
      toValue: lit ? 1 : 0,
      duration: motion.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [lit, fill]);

  // An unlit today pulses gently — a "still time" cue that needs no notification.
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isToday) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isToday, pulse]);

  return (
    <Pressable
      onPress={interactive ? onPress : undefined}
      style={styles.cell}
      accessibilityRole="button"
      accessibilityLabel={`${day.date}, ${describe(day.state)}`}
      accessibilityState={{ disabled: !interactive, selected }}
    >
      <Text style={[styles.initial, future && styles.dim]}>{initial}</Text>

      <Animated.View
        style={[
          styles.circle,
          day.state === 'past-empty' && styles.circlePast,
          isToday && styles.circleToday,
          future && styles.circleFuture,
          selected && styles.circleSelected,
          isToday && {
            transform: [
              { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) },
            ],
          },
        ]}
      >
        {/* The lit fill grows from the bottom edge upward. */}
        <Animated.View
          style={[
            styles.flameFill,
            {
              height: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              opacity: fill,
            },
          ]}
        />
        {lit ? (
          <FireIcon size={13} color={colors.bg} weight="fill" />
        ) : (
          <Text style={[styles.number, future && styles.dim]}>{dayNumber(day.date)}</Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

function describe(state: DayState): string {
  switch (state) {
    case 'completed': return 'logged';
    case 'today-empty': return 'today, nothing logged yet';
    case 'past-empty': return 'nothing logged';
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

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { alignItems: 'center', gap: 1, flex: 1 },
  date: { ...typography.row, fontWeight: '500', color: colors.text },
  jump: { ...typography.caption, fontSize: 10, color: colors.accent },
  step: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  stepDisabled: { opacity: 0.3 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { alignItems: 'center', gap: 5, flex: 1 },
  initial: { ...typography.caption, fontSize: 10, color: colors.textFaint },
  circle: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.gold,
  },
  circlePast: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.divider },
  circleToday: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.accent },
  circleFuture: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.divider,
    opacity: 0.35,
  },
  circleSelected: { borderWidth: 2, borderColor: colors.accentBright },
  flameFill: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    backgroundColor: colors.gold,
  },
  number: { ...typography.caption, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  dim: { opacity: 0.5 },
});
