import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';

import { BellIcon, CalendarBlankIcon, PaintBrushIcon } from 'phosphor-react-native';

import {
  Card, Row, Screen, ScreenHeader, SectionDivider, Segmented, Stepper, Toggle,
} from '@/components';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { allowReminder, cancelReminder, scheduleReminder } from '@/features/settings/reminder';
import { LANGUAGE_SETTINGS, useStrings } from '@/i18n';
import {
  LAST_REMINDER_MINUTES, REMINDER_STEP_MINUTES, formatMinuteOfDay,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { GraphView } from '@/types';

/*
  All four, matching the switch on the Graphs page itself.

  It offered three. The Graphs page has offered `day` as well since its period
  bar was built, so the one period you could not set as your default was the
  one you would most often want on opening — and a setting that cannot express
  what the screen can do reads as broken before you even press it.
*/
const VIEWS = ['day', 'week', 'month', 'year'] as const;
const WEEK_START = ['sunday', 'monday'] as const;

/** In the order they are chosen between, not alphabetical. */
const THEMES = ['dark', 'light', 'system'] as const;

/** The time stepper's width: two 34-wide buttons and room for `23:45`. */
const TIME_STEPPER_WIDTH = 150;


/**
 * `settings-general`.
 *
 * The unit rows the prototype had — "Unit preferences", weight and distance
 * units, pace format — are deliberately absent. The app is metric-only, so
 * there is nothing to choose and no columns behind them.
 */
export default function GeneralSettingsScreen() {
  const styles = useStyles();
  const t = useStrings();
  const words = t.settings.general;

  const settings = useSettings();
  const update = useUpdateSettings();
  /** While the permission dialog is up, so a second tap cannot ask twice. */
  const [asking, setAsking] = useState(false);

  /** A scheduling call that failed, said rather than swallowed. */
  const reportReminderError = (cause: unknown) => {
    Alert.alert(words.reminderFailed, cause instanceof Error ? cause.message : String(cause));
  };

  /*
    On: ask, schedule, and only then remember it as on — so a refusal or a
    failed schedule leaves the switch off, saying what is actually true.
    Off: forget it and cancel. The time is kept either way.
  */
  const toggleReminder = async (on: boolean) => {
    if (!on) {
      update({ reminderEnabled: false });
      cancelReminder().catch(reportReminderError);
      return;
    }
    setAsking(true);
    try {
      const permission = await allowReminder(t.reminder);
      if (permission === 'unavailable') {
        Alert.alert(words.expoGoTitle, words.expoGoBody);
        return;
      }
      if (permission === 'blocked') {
        Alert.alert(words.blockedTitle, words.blockedBody, [
          { text: t.common.notNow, style: 'cancel' },
          { text: t.common.openSettings, onPress: () => { void Linking.openSettings(); } },
        ]);
        return;
      }
      if (permission === 'denied') return;
      await scheduleReminder(settings.reminderMinutes, t.reminder);
      update({ reminderEnabled: true });
    } catch (cause) {
      reportReminderError(cause);
    } finally {
      setAsking(false);
    }
  };

  const changeTime = (minutes: number) => {
    update({ reminderMinutes: minutes });
    if (settings.reminderEnabled) scheduleReminder(minutes, t.reminder).catch(reportReminderError);
  };

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle={t.tabs.settings} title={words.title} divider inline />

      <SectionDivider
        label={words.appearance}
        icon={<PaintBrushIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        {/*
          English and Français, then the phone's own choice — the same order
          as the theme row below it. Choosing one repaints every screen at
          once: the words are read through `useStrings`, which follows the
          setting the way the colours follow the theme.
        */}
        <Row
          label={words.language}
          right={
            <Segmented
              options={LANGUAGE_SETTINGS}
              labels={words.languages}
              value={settings.language}
              onChange={(language) => update({ language })}
            />
          }
        />
        {/*
          A real control now that there is a second palette to switch to.

          "Follow system" is offered and is not the default. A tracker is
          opened in a gym at six in the morning and in bed at midnight, and
          the phone's own setting is usually right about which of those it
          is — but choosing for yourself has to stay possible, because the
          phone is often wrong about a room.
        */}
        <Row
          label={words.theme}
          right={
            <Segmented
              options={THEMES}
              labels={words.themes}
              value={settings.theme}
              onChange={(theme) => update({ theme })}
            />
          }
        />
      </Card>

      <SectionDivider
        label={words.weeksAndGraphs}
        icon={<CalendarBlankIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={words.weekStartsOn}
          right={
            <Segmented
              options={WEEK_START}
              labels={words.weekdays}
              value={settings.startOfWeek === 1 ? 'monday' : 'sunday'}
              onChange={(day) => update({ startOfWeek: day === 'monday' ? 1 : 0 })}
            />
          }
        />
        <Row
          label={words.defaultGraphView}
          right={
            <Segmented
              options={VIEWS}
              labels={t.common.periods}
              value={settings.defaultGraphView}
              onChange={(defaultGraphView: GraphView) => update({ defaultGraphView })}
            />
          }
        />
      </Card>

      <SectionDivider
        label={words.reminders}
        icon={<BellIcon size={13} color={colors.textSecondary} />}
      />

      {/*
        A real switch now, stored in the settings row and scheduled with the
        phone (`features/settings/reminder.ts`). The time row appears only
        while it is on: there is nothing to set the time of otherwise, and the
        time you chose is kept for when it comes back on.

        "Around", because it is: without the exact-alarm permission — which
        Android grants alarm clocks and calendars, not trackers — the phone may
        hold a scheduled notification back by up to an hour to batch its
        wake-ups. For a nudge to log the day, that is the right trade.
      */}
      <Card>
        <Row
          label={words.dailyReminder}
          sub={settings.reminderEnabled
            ? words.reminderOn(formatMinuteOfDay(settings.reminderMinutes))
            : words.reminderOff}
          right={
            <Toggle
              value={settings.reminderEnabled}
              onValueChange={(on) => { void toggleReminder(on); }}
              label={words.dailyReminder}
              disabled={asking}
            />
          }
        />
        {settings.reminderEnabled ? (
          <Row
            label={words.time}
            right={
              <View style={styles.timeStepper}>
                <Stepper
                  value={settings.reminderMinutes}
                  display={formatMinuteOfDay(settings.reminderMinutes)}
                  min={0}
                  max={LAST_REMINDER_MINUTES}
                  step={REMINDER_STEP_MINUTES}
                  onChange={changeTime}
                  label={words.reminderTime}
                />
              </View>
            }
          />
        ) : null}
      </Card>

      <Text style={styles.note}>{words.note}</Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  timeStepper: { width: TIME_STEPPER_WIDTH },
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
