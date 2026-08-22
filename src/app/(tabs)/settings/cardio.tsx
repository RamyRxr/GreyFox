import { StyleSheet, Text } from 'react-native';

import { AddButton, Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { cardioTypes } from '@/mocks';
import { colors, typography } from '@/theme';

/**
 * `settings-cardio`.
 *
 * As with General, the prototype's "Distance unit" and "Pace format" rows are
 * gone — the app is metric-only, so distances are kilometres and pace is
 * min/km, with nothing to configure.
 */
export default function CardioSettingsScreen() {
  return (
    <Screen>
      <ScreenHeader back kicker="Settings" title="Cardio" />

      <Card>
        <CardLabel>Activities</CardLabel>
        {cardioTypes.map((type) => (
          <Row
            key={type.id}
            label={type.name}
            sub={describeGoals(type.weeklyDistanceGoalM, type.weeklySessionGoal)}
            onPress={() => {}}
          />
        ))}
      </Card>

      <AddButton label="Add activity" />

      <Card>
        <CardLabel>Recording</CardLabel>
        <Row
          label="GPS accuracy filter"
          sub="Discards fixes worse than 25 m so distance is not inflated"
          value="25 m"
        />
        <Row
          label="Keep route data"
          sub="Every session stores its full track for the map"
          value="On"
        />
      </Card>

      <Text style={styles.note}>
        Distances are kilometres and pace is min/km throughout — the app is
        metric only.
      </Text>
    </Screen>
  );
}

function describeGoals(distanceM: number | null, sessions: number | null): string {
  const parts: string[] = [];
  if (distanceM) parts.push(`${(distanceM / 1000).toFixed(0)} km/week`);
  if (sessions) parts.push(`${sessions} sessions/week`);
  return parts.length > 0 ? parts.join(' · ') : 'No weekly goal';
}

const styles = StyleSheet.create({
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
