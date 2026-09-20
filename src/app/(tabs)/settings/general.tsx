import { useState } from 'react';
import { Text } from 'react-native';

import { BellIcon, CalendarBlankIcon, PaintBrushIcon } from 'phosphor-react-native';

import {
  Card, Row, Screen, ScreenHeader, SectionDivider, Segmented, Toggle,
} from '@/components';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { colors, makeStyles, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const WEEK_START = ['sunday', 'monday'] as const;
const LANGUAGES = ['English', 'Français'] as const;

/** In the order they are chosen between, not alphabetical. */
const THEMES = ['dark', 'light', 'system'] as const;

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
  const [reminders, setReminders] = useState(false);

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="General" />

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

      <Card>
        <Row
          label="Daily log reminder"
          sub="A local notification. Nothing leaves the phone."
          right={<Toggle value={reminders} onValueChange={setReminders} label="Daily reminder" />}
        />
      </Card>

      <Text style={styles.note}>
        Week start affects every rollup on the Home tab. Changing it re-buckets
        history rather than altering it. Reminders need expo-notifications and
        are not wired up yet.
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
