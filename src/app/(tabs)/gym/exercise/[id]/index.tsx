import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PencilSimpleIcon } from 'phosphor-react-native';

import {
  Badge, Button, Card, CardLabel, DeltaChip, EmptyState, MediaStrip, Screen,
  ScreenHeader, SetHistoryChart, StatRow, StatTile,
} from '@/components';
import {
  useExercise, useExerciseHistory, useExerciseMedia, useGymActions, useWorkout,
} from '@/features/gym';
import { formatKg, milestones, topSetKg } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/**
 * `exercise-detail` — stats, media, and every set ever logged.
 *
 * Every number here is derived, never stored: times done, best set and average
 * reps are aggregates over the exercise's sets. A stored "best weight" column
 * would go stale the first time an old set was corrected, and nothing would
 * report it.
 *
 * Badges are gold rather than purple. Purple means "active"; gold means
 * "achieved" — keeping the two apart is what stops one accent colour from
 * carrying four different meanings.
 */
export default function ExerciseDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useExercise(id);
  const history = useExerciseHistory(exercise?.id);
  const media = useExerciseMedia(id);
  const workout = useWorkout();
  const { addExerciseToWorkout } = useGymActions();

  if (!exercise) {
    return (
      <Screen>
        <ScreenHeader variant="page" title="Exercise" subtitle="Gym" />
        <Card>
          <EmptyState title="Exercise not found" hint="It may have been archived." />
        </Card>
      </Screen>
    );
  }

  const inWorkout = workout.entries.some((entry) => entry.exerciseId === id);

  const timesDone = history.length;
  const allSets = history.flatMap((entry) => entry.sets);
  const best = allSets.length > 0 ? topSetKg(allSets) : 0;
  const avgReps = allSets.length > 0
    ? allSets.reduce((sum, set) => sum + set.reps, 0) / allSets.length
    : 0;

  // Oldest first, so the chart reads left to right as progress over time.
  const ordered = [...history].reverse();
  const sessions = ordered.map((entry) => ({
    date: entry.date,
    sets: entry.sets.map((set) => ({ reps: set.reps, weightKg: set.weightKg })),
  }));

  const trophies = milestones({
    workouts: timesDone, sessions: 0, longestRunM: 0, streak: 0,
  }).filter((item) => item.id.startsWith('workouts'));

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title={exercise.name}
        subtitle={exercise.equipment ?? 'No equipment set'}
        control={
          <Pressable
            onPress={() => router.push(`/gym/exercise/${id}/edit`)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${exercise.name}`}
          >
            <PencilSimpleIcon size={18} color={colors.accent} />
          </Pressable>
        }
      />

      {/*
        Reachable from the exercise picker, so the obvious next thought after
        reading an exercise — "yes, that one" — has somewhere to go without
        navigating back and finding it again.
      */}
      {inWorkout ? (
        <View style={styles.added}>
          <Text style={styles.addedLabel}>Already in today's workout</Text>
        </View>
      ) : (
        <Button
          label="Add to today's workout"
          onPress={() => id && addExerciseToWorkout(id)}
        />
      )}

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
                current={topSetKg(ordered[ordered.length - 1].sets)}
                previous={topSetKg(ordered[0].sets)}
                unit="kg"
              />
            ) : undefined
          }
        >
          Every set
        </CardLabel>
        {sessions.length === 0 ? (
          <EmptyState
            title="Nothing logged yet"
            hint="Log this exercise from the Today tab and every set appears here."
          />
        ) : (
          <View style={styles.chartWrap}>
            <SetHistoryChart sessions={sessions} />
          </View>
        )}
      </Card>

      <Card>
        <CardLabel>Description</CardLabel>
        {exercise.description ? (
          <Text style={styles.description}>{exercise.description}</Text>
        ) : (
          <Text style={styles.descriptionEmpty}>
            No description yet. Add one when you edit this exercise — form cues
            are the thing you forget between sessions.
          </Text>
        )}
      </Card>

      <Card>
        <CardLabel>Photos & videos</CardLabel>
        <MediaStrip media={media} />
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

      <Card>
        <CardLabel>History</CardLabel>
        {history.length === 0 ? (
          <EmptyState title="No sessions yet" hint="Log it from the Today tab." />
        ) : (
          history.map((entry) => {
            const isRecord = entry.topSetKg === best && best > 0;
            return (
              <View key={entry.date} style={styles.entry}>
                <View style={styles.entryHead}>
                  <Text style={styles.entryDate}>{entry.date}</Text>
                  {isRecord ? <Badge label="Best" /> : null}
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
  added: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: 10,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  addedLabel: { ...typography.label, color: colors.accent, fontWeight: '600' },
  chartWrap: { paddingBottom: spacing.md },
  description: {
    ...typography.row,
    color: colors.textSecondary,
    lineHeight: 20,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  descriptionEmpty: {
    ...typography.caption,
    color: colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  trophies: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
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
