import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';

import { BellIcon, CalendarBlankIcon, PaintBrushIcon } from 'phosphor-react-native';

import {
  Card, Row, Screen, ScreenHeader, SectionDivider, Segmented, Stepper, Toggle,
} from '@/components';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { allowReminder, cancelReminder, scheduleReminder } from '@/features/settings/reminder';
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
const LANGUAGES = ['English', 'Français'] as const;

/** In the order they are chosen between, not alphabetical. */
const THEMES = ['dark', 'light', 'system'] as const;

/** The time stepper's width: two 34-wide buttons and room for `23:45`. */
const TIME_STEPPER_WIDTH = 150;

/** A scheduling call that failed, said rather than swallowed. */
function reportReminderError(cause: unknown): void {
  Alert.alert(
    'The reminder could not be set',
    cause instanceof Error ? cause.message : String(cause),
  );
}

/**
 * `settings-general`.
 *
 * The unit rows the prototype had — "Unit preferences", weight and distance
 * units, pace format — are deliberately absent. The app is metric-only, so
 * there is nothing to choose and no columns behind them.
 */
export default function GeneralSettingsScreen() {
  const styles = useStyles();

  const settings = useSettings();
  const update = useUpdateSettings();
  /** While the permission dialog is up, so a second tap cannot ask twice. */
  const [asking, setAsking] = useState(false);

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
      const permission = await allowReminder();
      if (permission === 'unavailable') {
        Alert.alert(
          'Not available in Expo Go',
          'Expo Go cannot schedule notifications. The reminder works in the installed app.',
        );
        return;
      }
      if (permission === 'blocked') {
        Alert.alert(
          'Notifications are off for GreyFox',
          'The phone will not ask again. Allow notifications for GreyFox in its settings, then switch this on.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open settings', onPress: () => { void Linking.openSettings(); } },
          ],
        );
        return;
      }
      if (permission === 'denied') return;
      await scheduleReminder(settings.reminderMinutes);
      update({ reminderEnabled: true });
    } catch (cause) {
      reportReminderError(cause);
    } finally {
      setAsking(false);
    }
  };

  const changeTime = (minutes: number) => {
    update({ reminderMinutes: minutes });
    if (settings.reminderEnabled) scheduleReminder(minutes).catch(reportReminderError);
  };

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="General" divider inline />

      <SectionDivider
        label="Appearance"
        icon={<PaintBrushIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label="Language"
          right={
            <Segmented
              options={LANGUAGES}
              value={settings.language as (typeof LANGUAGES)[number]}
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
          label="Theme"
          right={
            <Segmented
              options={THEMES}
              value={settings.theme}
              onChange={(theme) => update({ theme })}
            />
          }
        />
      </Card>

      <SectionDivider
        label="Weeks & graphs"
        icon={<CalendarBlankIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label="Week starts on"
          right={
            <Segmented
              options={WEEK_START}
              value={settings.startOfWeek === 1 ? 'monday' : 'sunday'}
              onChange={(day) => update({ startOfWeek: day === 'monday' ? 1 : 0 })}
            />
          }
        />
        <Row
          label="Default graph view"
          right={
            <Segmented
              options={VIEWS}
              value={settings.defaultGraphView}
              onChange={(defaultGraphView: GraphView) => update({ defaultGraphView })}
            />
          }
        />
      </Card>

      <SectionDivider
        label="Reminders"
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
          label="Daily log reminder"
          sub={settings.reminderEnabled
            ? `Every day around ${formatMinuteOfDay(settings.reminderMinutes)}`
            : 'A nudge to log the day, at a time you choose.'}
          right={
            <Toggle
              value={settings.reminderEnabled}
              onValueChange={(on) => { void toggleReminder(on); }}
              label="Daily log reminder"
              disabled={asking}
            />
          }
        />
        {settings.reminderEnabled ? (
          <Row
            label="Time"
            right={
              <View style={styles.timeStepper}>
                <Stepper
                  value={settings.reminderMinutes}
                  display={formatMinuteOfDay(settings.reminderMinutes)}
                  min={0}
                  max={LAST_REMINDER_MINUTES}
                  step={REMINDER_STEP_MINUTES}
                  onChange={changeTime}
                  label="reminder time"
                />
              </View>
            }
          />
        ) : null}
      </Card>

      <Text style={styles.note}>
        Week start affects every rollup on the Home tab. Changing it re-buckets
        history rather than altering it. Default graph view is the period each
        section of Graphs opens on. The reminder comes from the phone itself:
        nothing is sent anywhere to deliver it.
      </Text>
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
