import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CaretRightIcon, CheckIcon } from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, ProgressBar, RestTimerChip, Row,
  Screen, ScreenHeader,
} from '@/components';
import {
  isEntryComplete, summariseEntry, toWorkoutSets, useExercises, useGymActions,
  useLastSessionSummary, useWorkout, useWorkoutTemplates, volumeKg,
} from '@/features/gym';
import { formatKg } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Exercise, WorkoutEntry } from '@/types';

/** Rough minutes per remaining exercise, for the "time left" estimate. */
const MINUTES_PER_EXERCISE = 5;

/**
 * The live session.
 *
 * Two things the earlier version got wrong. It printed every logged set under
 * the exercise name, which turned a scannable list into a wall of numbers —
 * the sets belong on the exercise's own screen, one tap away. And it had no
 * way to close out an exercise without typing sets into it, so bodyweight work
 * and anything finished away from the phone could never be marked complete.
 */
export default function WorkoutScreen() {
  const router = useRouter();
  const workout = useWorkout();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const lastSessionSummary = useLastSessionSummary();
  const {
    startWorkoutFromTemplate, addExerciseToWorkout, toggleWorkoutDone, clearWorkout,
  } = useGymActions();
  const [picking, setPicking] = useState(false);

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  if (workout.entries.length === 0) {
    return (
      <Screen>
        <ScreenHeader variant="page" subtitle="Today" title="Today's workout" />
        <Card>
          <EmptyState
            icon={<BarbellIcon size={30} color={colors.textFaint} />}
            title="No exercises yet"
            hint="Start from one of your templates, or add exercises one at a time."
          />
        </Card>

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

  const done = workout.entries.filter(isEntryComplete).length;
  const remaining = workout.entries.length - done;
  const totalKg = workout.entries.reduce((sum, entry) => {
    const exercise = byId.get(entry.exerciseId);
    return sum + volumeKg(toWorkoutSets(entry), exercise?.measurementKind ?? 'weight_reps');
  }, 0);

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        subtitle={`${workout.templateName ?? 'Workout'} · in progress`}
        title="Today's workout"
      />

      <RestTimerChip />

      <Card>
        <CardLabel action={<Text style={styles.volume}>{formatKg(totalKg)}</Text>}>
          {done} of {workout.entries.length} done
        </CardLabel>
        <View style={styles.progressWrap}>
          <ProgressBar progress={done / workout.entries.length} />
          <Text style={styles.progressLabel}>
            {remaining === 0
              ? 'All exercises logged'
              : `${remaining} left · about ${remaining * MINUTES_PER_EXERCISE} min`}
          </Text>
        </View>
      </Card>

      <View style={styles.list}>
        {workout.entries.map((entry) => (
          <ExerciseCard
            key={entry.exerciseId}
            entry={entry}
            exercise={byId.get(entry.exerciseId)}
            last={lastSessionSummary[entry.exerciseId]}
            onToggle={() => toggleWorkoutDone(entry.exerciseId)}
            onOpen={() => router.push(`/today/workout/${entry.exerciseId}`)}
          />
        ))}
      </View>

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
    </Screen>
  );
}

interface CardProps {
  entry: WorkoutEntry;
  exercise: Exercise | undefined;
  last: string | undefined;
  onToggle: () => void;
  onOpen: () => void;
}

/**
 * One exercise in the session.
 *
 * The check is its own 44pt target, separate from the row, so marking
 * something complete and opening it to log sets are two different gestures
 * that cannot be confused for one another.
 *
 * The subtitle deliberately does NOT list the sets. It carries one fact — how
 * many sets, or what you did last time — and the detail lives one tap away.
 */
function ExerciseCard({ entry, exercise, last, onToggle, onOpen }: CardProps) {
  const sets = toWorkoutSets(entry);
  const complete = isEntryComplete(entry);
  const summary = summariseEntry(entry, exercise);

  const subtitle = sets.length > 0
    ? `${sets.length} set${sets.length === 1 ? '' : 's'} logged`
    : entry.done
      ? 'Marked done'
      : last
        ? `Last: ${last}`
        : 'Tap to log';

  return (
    <View style={[styles.card, complete && styles.cardDone]}>
      <Pressable
        onPress={onToggle}
        style={styles.checkTarget}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: complete }}
        accessibilityLabel={`Mark ${exercise?.name ?? 'exercise'} done`}
      >
        <View style={[styles.check, complete && styles.checkOn]}>
          {complete ? <CheckIcon size={14} color={colors.onAccent} weight="bold" /> : null}
        </View>
      </Pressable>

      <Pressable style={styles.body} onPress={onOpen} accessibilityRole="button">
        <Text style={[styles.name, complete && styles.nameDone]} numberOfLines={1}>
          {exercise?.name ?? 'Exercise'}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>{subtitle}</Text>
      </Pressable>

      {summary ? (
        <Text style={styles.top}>{summariseTop(summary)}</Text>
      ) : null}
      <CaretRightIcon size={15} color={colors.textFaint} />
    </View>
  );
}

/** Pulls just the weight off the end of a set summary, for the row's right edge. */
function summariseTop(summary: string): string {
  const parts = summary.split(' · ');
  return parts[parts.length - 1];
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  list: { gap: spacing.sm },
  progressWrap: { paddingHorizontal: 12, paddingBottom: spacing.md, gap: 6 },
  progressLabel: { ...typography.caption, color: colors.textMuted },
  volume: { ...typography.caption, color: colors.accent },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingRight: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  cardDone: { backgroundColor: colors.inset },
  checkTarget: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: -8,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.neutral700,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  body: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...typography.row, color: colors.text },
  nameDone: { color: colors.textSecondary },
  sub: { ...typography.caption, color: colors.textMuted },
  top: {
    ...typography.caption,
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
