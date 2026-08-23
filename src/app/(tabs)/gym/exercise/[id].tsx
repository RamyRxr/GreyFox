import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import {
  Badge, Card, CardLabel, DeltaChip, EmptyState, Screen, ScreenHeader, Sparkline,
  StatRow, StatTile,
} from '@/components';
import { useExercise, useExerciseHistory } from '@/features/gym';
import { formatKg, milestones, topSetKg } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/**
 * `exercise-detail` — stats and history for one exercise.
 *
 * Every number here is derived, never stored: times done, best set and average
 * reps are aggregates over the exercise's sets. A stored "best weight" column
 * would go stale the first time an old set was corrected, and nothing would
 * report it.
 *
 * The badges are gold rather than purple. Purple means "active"; gold means
 * "achieved" — keeping the two apart is what stops one accent colour from
 * carrying four different meanings.
 */
export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useExercise(id);
  const history = useExerciseHistory(exercise?.id);

  if (!exercise) {
    return (
      <Screen>
        <ScreenHeader variant="page" subtitle="Gym" title="Exercise" />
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
  const ordered = [...history].reverse();
  const points = ordered.map((entry) => ({ value: entry.topSetKg }));

  const trophies = milestones({
    workouts: timesDone,
    sessions: 0,
    longestRunM: 0,
    streak: 0,
  }).filter((item) => item.id.startsWith('workouts'));

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        subtitle={exercise.equipment ?? 'Exercise'}
        title={exercise.name}
      />

      <StatRow>
        <StatTile value={String(timesDone)} label="times done" />
        <StatTile value={formatKg(best)} label="best set" accent />
        <StatTile value={avgReps.toFixed(1)} label="avg reps" />
      </StatRow>

      <Card>
        <CardLabel
          action={
            ordered.length >= 2 ? (
              <DeltaChip
                current={ordered[ordered.length - 1].topSetKg}
                previous={ordered[0].topSetKg}
                unit="kg"
              />
            ) : undefined
          }
        >
          Top set over time
        </CardLabel>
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
              isAnimated
              animationDuration={700}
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

      <Card>
        <CardLabel>Trophies</CardLabel>
        <View style={styles.trophies}>
          {trophies.map((item) => (
            <Badge
              key={item.id}
              kind="milestone"
              label={item.achieved ? item.label : item.hint}
              muted={!item.achieved}
            />
          ))}
        </View>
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
          history.map((entry) => {
            // The heaviest session in the list earns the record badge.
            const isRecord = entry.topSetKg === best && best > 0;
            return (
              <View key={entry.date} style={styles.entry}>
                <View style={styles.entryHead}>
                  <Text style={styles.entryDate}>{entry.date}</Text>
                  {isRecord ? <Badge label="Best" /> : null}
                  <Sparkline
                    values={entry.sets.map((set) => set.weightKg)}
                    height={14}
                  />
                  <Text style={styles.entryTop}>{formatKg(entry.topSetKg)}</Text>
                </View>
                <Text style={styles.entrySets}>
                  {entry.sets.map((set) => `${set.reps}×${set.weightKg}`).join('   ')}
                </Text>
                {entry.note ? <Text style={styles.entryNote}>{entry.note}</Text> : null}
              </View>
            );
          })
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 6, paddingBottom: spacing.md },
  trophies: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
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
    gap: 4,
  },
  entryHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  entryDate: { ...typography.row, color: colors.text, flex: 1 },
  entryTop: { ...typography.caption, color: colors.accent, fontVariant: ['tabular-nums'] },
  entrySets: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  entryNote: { ...typography.caption, color: colors.textMuted, fontStyle: 'italic' },
});
