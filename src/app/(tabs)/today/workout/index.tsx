import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CheckCircleIcon, CircleIcon } from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, ProgressBar, RestTimerChip, Row,
  Screen, ScreenHeader,
} from '@/components';
import {
  summariseEntry, toWorkoutSets, useExercises, useGymActions, useLastSessionSummary,
  useWorkout, useWorkoutTemplates, volumeKg,
} from '@/features/gym';
import { formatKg } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/** Rough minutes per remaining exercise, for the "time left" estimate. */
const MINUTES_PER_EXERCISE = 5;

/**
 * `workout-empty` and `workout-active` are one route.
 *
 * The prototype draws them as two screens, but they are the same screen before
 * and after exercises exist. Rendering an empty state instead of duplicating
 * the file also means the empty case is actually reachable — an earlier version
 * hardcoded "started", so the empty state existed but could never appear.
 */
export default function WorkoutScreen() {
  const router = useRouter();
  const workout = useWorkout();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const lastSessionSummary = useLastSessionSummary();
  const { startWorkoutFromTemplate, addExerciseToWorkout, clearWorkout } = useGymActions();
  const [picking, setPicking] = useState(false);

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  if (workout.entries.length === 0) {
    return (
      <Screen>
        <ScreenHeader variant="page" kicker="Today" title="Today's workout" />
        <Card>
          <EmptyState
            icon={<BarbellIcon size={30} color={colors.textFaint} />}
            title="No exercises yet"
            hint="Start from one of your templates, or add exercises one at a time."
          />
        </Card>

        {/*
          The most recently used template goes first and is styled as the
          primary action — repeating the last session is the common case.
        */}
        <View style={styles.actions}>
          {templates.map((template, index) => (
            <Button
              key={template.id}
              variant={index === 0 ? 'primary' : 'secondary'}
              label={index === 0 ? `Continue ${template.name}` : `Start ${template.name}`}
              onPress={() => startWorkoutFromTemplate(template.id)}
            />
          ))}
        </View>

        <Card>
          <CardLabel>Or add one exercise</CardLabel>
          {exercises.slice(0, 6).map((exercise) => (
            <Row
              key={exercise.id}
              label={exercise.name}
              sub={exercise.equipment ?? undefined}
              onPress={() => addExerciseToWorkout(exercise.id)}
            />
          ))}
        </Card>
      </Screen>
    );
  }

  const done = workout.entries.filter((entry) => entry.sets.length > 0).length;
  const remaining = workout.entries.length - done;
  const totalKg = workout.entries.reduce((sum, entry) => {
    const exercise = byId.get(entry.exerciseId);
    return sum + volumeKg(toWorkoutSets(entry), exercise?.measurementKind ?? 'weight_reps');
  }, 0);

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        kicker={`${workout.templateName ?? 'Workout'} · ${done}/${workout.entries.length} done`}
        title="Today's workout"
      />

      <RestTimerChip />

      <Card>
        <CardLabel action={<Text style={styles.volume}>{formatKg(totalKg)}</Text>}>
          Progress
        </CardLabel>
        <View style={styles.progressWrap}>
          <ProgressBar progress={done / workout.entries.length} />
          <Text style={styles.progressLabel}>
            {remaining === 0
              ? 'All exercises logged'
              : `${remaining} left · about ${remaining * MINUTES_PER_EXERCISE} min`}
          </Text>
        </View>

        {workout.entries.map((entry) => {
          const exercise = byId.get(entry.exerciseId);
          const summary = summariseEntry(entry, exercise);
          const last = lastSessionSummary[entry.exerciseId];
          return (
            <Row
              key={entry.exerciseId}
              label={exercise?.name ?? 'Exercise'}
              sub={summary ?? (last ? `Last: ${last}` : 'Tap to log')}
              icon={
                summary ? (
                  <CheckCircleIcon size={18} color={colors.accent} weight="fill" />
                ) : (
                  <CircleIcon size={18} color={colors.textFaint} />
                )
              }
              onPress={() => router.push(`/today/workout/${entry.exerciseId}`)}
            />
          );
        })}
      </Card>

      {picking ? (
        <Card>
          <CardLabel>Add an exercise</CardLabel>
          {exercises
            .filter((exercise) =>
              !workout.entries.some((entry) => entry.exerciseId === exercise.id))
            .map((exercise) => (
              <Row
                key={exercise.id}
                label={exercise.name}
                sub={exercise.equipment ?? undefined}
                onPress={() => {
                  addExerciseToWorkout(exercise.id);
                  setPicking(false);
                }}
              />
            ))}
        </Card>
      ) : (
        <AddButton label="Add exercise" onPress={() => setPicking(true)} />
      )}

      <Button label="Finish workout" onPress={() => { clearWorkout(); router.back(); }} />
      <Text style={styles.hint}>
        Volume counts the weight you lifted — bodyweight exercises contribute
        only what you added.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  progressWrap: { paddingHorizontal: 12, paddingBottom: spacing.md, gap: 6 },
  progressLabel: { ...typography.caption, color: colors.textMuted },
  volume: { ...typography.caption, color: colors.accent },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 15,
  },
});
