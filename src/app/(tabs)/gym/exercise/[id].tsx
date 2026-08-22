import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { Card, CardLabel, EmptyState, Screen, ScreenHeader, StatRow, StatTile } from '@/components';
import { useExercise, useExerciseHistory } from '@/features/gym';
import { formatKg, topSetKg } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/**
 * `exercise-detail` — stats and history for one exercise.
 *
 * Every number here is derived, never stored: times done, best set and average
 * reps are aggregates over the exercise's sets. A stored "best weight" column
 * would go stale the first time an old set was corrected, and nothing would
 * report it.
 */
export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useExercise(id);
  const history = useExerciseHistory(exercise?.id);

  if (!exercise) {
    return (
      <Screen>
        <ScreenHeader back kicker="Gym" title="Exercise" />
        <Card>
          <EmptyState title="Exercise not found" hint="It may have been archived." />
        </Card>
      </Screen>
    );
  }

  const timesDone = history.length;
  const allSets = history.flatMap((entry) => entry.sets);
  const best = allSets.length > 0 ? topSetKg(allSets) : 0;
  const avgReps = allSets.length > 0
    ? allSets.reduce((sum, set) => sum + set.reps, 0) / allSets.length
    : 0;

  // Oldest first, so the line reads left to right as progress over time.
  const points = [...history].reverse().map((entry) => ({ value: entry.topSetKg }));

  return (
    <Screen>
      <ScreenHeader back kicker={exercise.equipment ?? 'Exercise'} title={exercise.name} />

      <StatRow>
        <StatTile value={String(timesDone)} label="times done" />
        <StatTile value={formatKg(best)} label="best set" accent />
        <StatTile value={avgReps.toFixed(1)} label="avg reps" />
      </StatRow>

      <Card>
        <CardLabel>Top set over time</CardLabel>
        {points.length < 2 ? (
          <EmptyState
            title="Not enough history"
            hint="Log this exercise a few times and a trend appears here."
          />
        ) : (
          <View style={styles.chart}>
            <LineChart
              data={points}
              curved
              thickness={2}
              color={colors.accent}
              dataPointsColor={colors.accent}
              hideRules
              hideYAxisText
              yAxisColor="transparent"
              xAxisColor={colors.divider}
              initialSpacing={12}
              height={110}
              adjustToWidth
            />
          </View>
        )}
      </Card>

      {exercise.description ? (
        <Card>
          <CardLabel>Notes</CardLabel>
          <Text style={styles.description}>{exercise.description}</Text>
        </Card>
      ) : null}

      <Card>
        <CardLabel>History</CardLabel>
        {history.length === 0 ? (
          <EmptyState title="No sessions yet" hint="Log it from the Today tab." />
        ) : (
          history.map((entry) => (
            <View key={entry.date} style={styles.entry}>
              <View style={styles.entryHead}>
                <Text style={styles.entryDate}>{entry.date}</Text>
                <Text style={styles.entryTop}>{formatKg(entry.topSetKg)} top</Text>
              </View>
              <Text style={styles.entrySets}>
                {entry.sets.map((set) => `${set.reps}×${set.weightKg}`).join('   ')}
              </Text>
              {entry.note ? <Text style={styles.entryNote}>{entry.note}</Text> : null}
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 6, paddingBottom: spacing.md },
  description: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 17,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  entry: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    gap: 3,
  },
  entryHead: { flexDirection: 'row', alignItems: 'center' },
  entryDate: { ...typography.row, color: colors.text, flex: 1 },
  entryTop: { ...typography.caption, color: colors.accent },
  entrySets: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  entryNote: { ...typography.caption, color: colors.textMuted, fontStyle: 'italic' },
});
