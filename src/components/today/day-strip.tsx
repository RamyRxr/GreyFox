import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ArrowUUpLeftIcon, FireIcon } from 'phosphor-react-native';

import { SwipeDeck } from '../ui/swipe-deck';
import { DayCircle, useWeekStripStyles } from './week-strip-parts';
import { StepButton } from '../ui/step-button';
import { useWeek } from '@/features/days';
import { useSettings } from '@/features/settings';
import { useStrings } from '@/i18n';
import { addDays, todayKey } from '@/lib';
import { colors } from '@/theme';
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
  const styles = useWeekStripStyles();
  const t = useStrings();
  const words = t.today.strip;

  const settings = useSettings();
  const initials = t.dates.weekdayInitials(settings.startOfWeek);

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
        <StepButton
          direction={-1}
          onPress={() => onSelectDay(addDays(selected, -1))}
          label={words.previousDay}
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
          {t.dates.fullDate(selected)}
        </Animated.Text>

        <StepButton
          direction={1}
          disabled={!canGoForward}
          onPress={() => onSelectDay(addDays(selected, 1))}
          label={words.nextDay}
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
                mark={<FireIcon size={9} color={colors.gold} weight="fill" />}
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
          accessibilityLabel={words.jumpToday}
        >
          <ArrowUUpLeftIcon size={13} color={colors.today} />
          <Text style={styles.jumpLabel}>{words.jumpToday}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
