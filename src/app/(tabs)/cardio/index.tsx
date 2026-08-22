import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AddButton, Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { useCardioTypes, useMonthlyTotals } from '@/features/cardio';
import { useStreak } from '@/features/settings';
import { formatKm } from '@/lib';
import { colors, typography } from '@/theme';

/**
 * `cardio-types` — the activity types and their totals.
 *
 * The prototype calls these "sections"; the schema calls them types. One word
 * is better than two, so the app says types everywhere.
 */
export default function CardioTypesScreen() {
  const router = useRouter();
  const types = useCardioTypes();
  const totals = useMonthlyTotals();
  const streak = useStreak();

  const totalM = Object.values(totals).reduce((sum, total) => sum + total.distanceM, 0);

  return (
    <Screen>
      <ScreenHeader kicker={`This month · ${formatKm(totalM, 1)}`} title="Cardio" streak={streak} />

      <Card>
        <CardLabel>Activities</CardLabel>
        {types.map((type) => {
          const total = totals[type.id];
          return (
            <Row
              key={type.id}
              label={type.name}
              sub={
                total
                  ? `${total.sessions} session${total.sessions === 1 ? '' : 's'} · ${formatKm(total.distanceM, 1)}`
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
