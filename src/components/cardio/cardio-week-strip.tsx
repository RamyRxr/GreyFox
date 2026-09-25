import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ArrowUUpLeftIcon, SneakerMoveIcon } from 'phosphor-react-native';

import { DayCircle, StripStep, useWeekStripStyles } from '../today/week-strip-parts';
import { SwipeDeck } from '../ui/swipe-deck';
import type { Day, DayState } from '@/features/days';
import { formatWeekRange, isFuture, periodDates, todayKey, weekdayInitials } from '@/lib';
import { colors } from '@/theme';
import type { DateKey } from '@/types';

interface Props {
  /** 0 is this week, -1 last week. Never positive: there is nothing to see ahead. */
  offset: number;
  weekStartsOn: 0 | 1;
  /** How many sessions each date has. A date that is absent has none. */
  sessionsOn: ReadonlyMap<DateKey, number>;
  onChangeOffset: (offset: number) => void;
  /** A day with cardio on it. Days without are not tappable. */
  onPressDay: (date: DateKey) => void;
}

/**
 * The Cardio tab's week: Today's strip, with a different meaning and a
 * different step.
 *
 * - **The gold ring means a cardio session**, not "anything logged". A day of
 *   hours and meals with no run in it is an empty day here.
 * - **The arrows move a whole week.** Today's arrows step a day because Today
 *   is about one day; this strip is about a week, and its cards below follow
 *   it. It stops at the current week — there is nothing ahead to look at.
 * - **Only a day with cardio can be tapped**, and it opens that session.
 *
 * The circles, their animations and the frame are the same pieces Today's
 * strip is built from (`week-strip-parts`).
 */
export function CardioWeekStrip({
  offset, weekStartsOn, sessionsOn, onChangeOffset, onPressDay,
}: Props) {
  const styles = useWeekStripStyles();

  const initials = weekdayInitials(weekStartsOn);
  const atNow = offset >= 0;
  const weekOf = (step: number): Day[] =>
    periodDates('week', offset + step, weekStartsOn).map((date) => ({
      date,
      state: dayState(date, sessionsOn.get(date) ?? 0),
    }));
  const dates = periodDates('week', offset, weekStartsOn);

  const step = (direction: -1 | 1) => {
    if (direction === 1 && atNow) return;
    onChangeOffset(offset + direction);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <StripStep direction={-1} onPress={() => step(-1)} label="Previous week" />
        <Animated.Text key={dates[0]} entering={FadeIn.duration(190)} style={styles.date}>
          {formatWeekRange(dates)}
        </Animated.Text>
        <StripStep direction={1} disabled={atNow} onPress={() => step(1)} label="Next week" />
      </View>

      <SwipeDeck
        page={dates[0]}
        onStep={step}
        canGoForward={!atNow}
        renderPage={(page) => (
          <View style={styles.row}>
            {weekOf(page).map((day, index) => (
              <DayCircle
                key={day.date}
                day={day}
                initial={initials[index]}
                selected={false}
                interactive={day.state === 'completed'}
                onPress={() => onPressDay(day.date)}
                mark={<SneakerMoveIcon size={9} color={colors.gold} weight="fill" />}
                litLabel={describeCount(sessionsOn.get(day.date) ?? 0)}
              />
            ))}
          </View>
        )}
      />

      {!atNow ? (
        <Pressable
          style={styles.jump}
          onPress={() => onChangeOffset(0)}
          accessibilityRole="button"
          accessibilityLabel="Back to this week"
        >
          <ArrowUUpLeftIcon size={13} color={colors.today} />
          <Text style={styles.jumpLabel}>Back to this week</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function dayState(date: DateKey, sessions: number): DayState {
  if (sessions > 0) return 'completed';
  if (isFuture(date)) return 'future';
  return date === todayKey() ? 'today-empty' : 'past-empty';
}

function describeCount(count: number): string {
  return count === 1 ? 'one cardio session' : `${count} cardio sessions`;
}
