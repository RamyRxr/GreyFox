import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Card, CardLabel, Row, Screen, ScreenHeader, Segmented } from '@/components';
import { Toggle } from '@/components/toggle';
import { settings } from '@/mocks';
import { colors, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const WEEK_START = ['sunday', 'monday'] as const;

/**
 * `settings-general`.
 *
 * The unit rows the prototype had — "Unit preferences", weight and distance
 * units, pace format — are deliberately absent. The app is metric-only, so
 * there is nothing to choose and no columns behind them.
 */
export default function GeneralSettingsScreen() {
  const [reminders, setReminders] = useState(false);
  const [weekStart, setWeekStart] = useState<'sunday' | 'monday'>(
    settings.startOfWeek === 1 ? 'monday' : 'sunday',
  );
  const [defaultView, setDefaultView] = useState<GraphView>(settings.defaultGraphView);

  return (
    <Screen>
      <ScreenHeader back kicker="Settings" title="General" />

      <Card>
        <CardLabel>Appearance</CardLabel>
        <Row label="Language" value={settings.language} onPress={() => {}} />
        <Row label="Theme" value="Dark" />
      </Card>

      <Card>
        <CardLabel>Weeks and graphs</CardLabel>
        <Row
          label="Week starts on"
          right={<Segmented options={WEEK_START} value={weekStart} onChange={setWeekStart} />}
        />
        <Row
          label="Default graph view"
          right={<Segmented options={VIEWS} value={defaultView} onChange={setDefaultView} />}
        />
      </Card>

      <Card>
        <CardLabel>Reminders</CardLabel>
        <Row
          label="Daily log reminder"
          sub="A local notification. Nothing leaves the phone."
          right={<Toggle value={reminders} onValueChange={setReminders} label="Daily reminder" />}
        />
      </Card>

      <Text style={styles.note}>
        Week start affects every rollup on the Home tab. Changing it re-buckets
        history rather than altering it.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
