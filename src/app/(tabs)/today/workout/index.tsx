import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CaretRightIcon, CheckIcon, PlayIcon, TimerIcon } from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, ExercisePicker, ProgressBar,
  RestTimerChip, Row, Screen, ScreenHeader,
} from '@/components';
import {
  isEntryComplete, summariseEntry, toWorkoutSets, useExercises, useGymActions,
  useLastSessionSummary, useMuscleGroups, useWorkout, useWorkoutTemplates, volumeKg,
} from '@/features/gym';
import { formatClock, formatKg, todayKey } from '@/lib';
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
  const groups = useMuscleGroups();
  const lastSessionSummary = useLastSessionSummary();
  const {
    startWorkoutFromTemplate, addExerciseToWorkout, toggleWorkoutDone,
    startWorkoutTimer, finishWorkout,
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

        <AddButton label="Add exercises" onPress={() => setPicking(true)} />

        <ExercisePicker
          visible={picking}
          exercises={exercises}
          groups={groups}
          excludeIds={workout.entries.map((entry) => entry.exerciseId)}
          onCancel={() => setPicking(false)}
          onConfirm={(ids) => {
            ids.forEach(addExerciseToWorkout);
            setPicking(false);
          }}
        />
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

      {/*
        The session clock is started by hand and stopped by Finish. Its elapsed
        minutes are what the Home tab reports as time trained — a figure that
        has to come from somewhere, and guessing it from the number of sets
        would be a fiction.
      */}
      {workout.startedAt ? (
        <Card>
          <View style={styles.sessionRow}>
            <TimerIcon size={17} color={colors.accent} />
            <Text style={styles.sessionLabel}>Session running</Text>
            <ElapsedClock startedAt={workout.startedAt} />
          </View>
        </Card>
      ) : (
        <Pressable
          style={styles.startSession}
          onPress={startWorkoutTimer}
          accessibilityRole="button"
        >
          <PlayIcon size={15} color={colors.onAccent} weight="fill" />
          <Text style={styles.startSessionLabel}>Start workout</Text>
        </Pressable>
      )}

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

      <AddButton label="Add exercises" onPress={() => setPicking(true)} />

      <ExercisePicker
        visible={picking}
        exercises={exercises}
        groups={groups}
        excludeIds={workout.entries.map((entry) => entry.exerciseId)}
        onCancel={() => setPicking(false)}
        onConfirm={(ids) => {
          ids.forEach(addExerciseToWorkout);
          setPicking(false);
        }}
      />

      <Button
        label="Finish workout"
        onPress={() => { finishWorkout(todayKey()); router.back(); }}
      />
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

/**
 * The session clock.
 *
 * Isolated so the second-by-second update re-renders one line of text rather
 * than the whole list of exercises behind it.
 */
function ElapsedClock({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const seconds = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  return <Text style={styles.sessionClock}>{formatClock(seconds)}</Text>;
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  list: { gap: spacing.sm },
  progressWrap: { paddingHorizontal: 12, paddingBottom: spacing.md, gap: 6 },
  progressLabel: { ...typography.caption, color: colors.textMuted },
  volume: { ...typography.caption, color: colors.accent },
  startSession: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 13,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  startSessionLabel: { fontSize: 13.5, fontWeight: '600', color: colors.onAccent },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  sessionLabel: { ...typography.row, color: colors.text, flex: 1 },
  sessionClock: {
    ...typography.row,
    fontWeight: '700',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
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
