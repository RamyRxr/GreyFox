import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AddButton, Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { cardioMonthlyTotals, cardioTypes, streak } from '@/mocks';
import { colors, typography } from '@/theme';

/**
 * `cardio-types` — the activity types and their monthly totals.
 *
 * The prototype calls these "sections"; the schema calls them types. One word
 * is better than two, so the app says types everywhere.
 */
export default function CardioTypesScreen() {
  const router = useRouter();

  const monthDistanceM = Object.values(cardioMonthlyTotals)
    .reduce((sum, total) => sum + total.distanceM, 0);

  return (
    <Screen>
      <ScreenHeader
        kicker={`This month · ${(monthDistanceM / 1000).toFixed(1)} km`}
        title="Cardio"
        streak={streak}
      />

      <Card>
        <CardLabel>Activities</CardLabel>
        {cardioTypes.map((type) => {
          const totals = cardioMonthlyTotals[type.id];
          return (
            <Row
              key={type.id}
              label={type.name}
              sub={
                totals
                  ? `${totals.sessions} sessions · ${(totals.distanceM / 1000).toFixed(1)} km this month`
                  : 'No sessions yet'
              }
              onPress={() => router.push(`/cardio/type/${type.id}`)}
            />
          );
        })}
      </Card>

      <AddButton label="Add activity" onPress={() => router.push('/cardio/type/new')} />

      <View style={styles.note}>
        <Text style={styles.noteText}>
          Recording a session happens in the Today tab — this tab is the
          catalogue and the history.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: 4 },
  noteText: { ...typography.caption, color: colors.textFaint, lineHeight: 15 },
});
