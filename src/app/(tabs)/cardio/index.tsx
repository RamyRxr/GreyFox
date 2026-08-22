import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import {
  AddButton, Card, CardLabel, ProgressBar, Row, Screen, ScreenHeader,
} from '@/components';
import { useCardioTypes, useMonthlyTotals } from '@/features/cardio';
import { useStreak } from '@/features/settings';
import { formatKm } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/**
 * `cardio-types` — the activity types and their totals.
 *
 * The prototype calls these "sections"; the schema calls them types. One word
 * is better than two, so the app says types everywhere.
 *
 * Weekly goals are collected in `settings-cardio` but were never visualised
 * anywhere. A goal you cannot see progress against is a number in a form, so
 * each activity with a goal now carries a bar.
 */
export default function CardioTypesScreen() {
  const router = useRouter();
  const types = useCardioTypes();
  const totals = useMonthlyTotals();
  const streak = useStreak();

  const totalM = Object.values(totals).reduce((sum, total) => sum + total.distanceM, 0);

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        kicker={`This month · ${formatKm(totalM, 1)}`}
        title="Cardio"
        streak={streak}
      />

      <Card>
        <CardLabel>Activities</CardLabel>
        {types.map((type) => {
          const total = totals[type.id];
          const goalM = type.weeklyDistanceGoalM;
          const done = total?.distanceM ?? 0;
          return (
            <View key={type.id}>
              <Row
                label={type.name}
                sub={
                  total
                    ? `${total.sessions} session${total.sessions === 1 ? '' : 's'} · ${formatKm(total.distanceM, 1)}`
                    : 'No sessions yet'
                }
                onPress={() => router.push(`/cardio/type/${type.id}`)}
              />
              {goalM ? (
                <View style={styles.goal}>
                  <ProgressBar progress={done / goalM} height={4} />
                  <Text style={styles.goalLabel}>
                    {formatKm(Math.min(done, goalM), 1)} of {formatKm(goalM, 0)} weekly goal
                    {done >= goalM ? ' · reached' : ''}
                  </Text>
                </View>
              ) : null}
            </View>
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
  goal: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: 5 },
  goalLabel: { ...typography.caption, fontSize: 10, color: colors.textMuted },
  note: { paddingHorizontal: 4 },
  noteText: { ...typography.caption, color: colors.textFaint, lineHeight: 15 },
});
