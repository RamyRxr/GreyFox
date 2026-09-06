import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ChartLineUpIcon, CheckIcon, PauseIcon, PlayIcon,
  StopIcon, TimerIcon,
} from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, ExercisePicker, MatrixClock,
  ProgressBar, RestTimerChip, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import {
  isEntryComplete, measurementBasis, summariseEntry, toWorkoutSets, useExercises,
  useGymActions, useMeasurementOptions,
  useLastSessionSummary, useMuscleGroups, useWorkout, useWorkoutTemplates, volumeKg,
} from '@/features/gym';
import { formatClock, formatKg, todayKey } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Exercise, MeasurementKind, WorkoutEntry } from '@/types';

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
    startWorkoutTimer, pauseWorkout, resumeWorkout, finishWorkout,
  } = useGymActions();
  const [picking, setPicking] = useState(false);

  const measurements = useMeasurementOptions();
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
          onOpenExercise={(id) => {
          setPicking(false);
          router.push(`/gym/exercise/${id}`);
        }}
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
    return sum + volumeKg(
      toWorkoutSets(entry),
      measurementBasis(measurements, exercise?.measurementKind ?? ""),
    );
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
        One control that changes shape rather than two that compete.

        Before a session starts there is a single Start; once running, that same
        slot becomes Pause and Finish side by side. Finish never sits at the
        bottom of a screen you have not started, and Pause never appears where
        there is nothing to pause.
      */}
      {workout.startedAt ? (
        <View style={styles.sessionBlock}>
          <View style={styles.sessionRow}>
            <TimerIcon
              size={17}
              color={workout.pausedAt ? colors.gold : colors.accent}
            />
            <Text style={styles.sessionLabel}>
              {workout.pausedAt ? 'Paused' : 'Session running'}
            </Text>
            <ElapsedClock
              startedAt={workout.startedAt}
              pausedAt={workout.pausedAt}
              pausedMs={workout.pausedMs}
            />
          </View>

          <View style={styles.sessionControls}>
            <Pressable
              style={[styles.sessionButton, styles.pauseButton]}
              onPress={workout.pausedAt ? resumeWorkout : pauseWorkout}
              accessibilityRole="button"
            >
              {workout.pausedAt ? (
                <PlayIcon size={15} color={colors.text} weight="fill" />
              ) : (
                <PauseIcon size={15} color={colors.text} weight="fill" />
              )}
              <Text style={styles.pauseLabel}>
                {workout.pausedAt ? 'Resume' : 'Pause'}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.sessionButton, styles.finishButton]}
              onPress={() => { finishWorkout(todayKey()); router.back(); }}
              accessibilityRole="button"
            >
              <StopIcon size={15} color={colors.onAccent} weight="fill" />
              <Text style={styles.finishLabel}>Finish</Text>
            </Pressable>
          </View>
        </View>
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

      <SectionDivider
        label="Progress"
        icon={<ChartLineUpIcon size={13} color={colors.textSecondary} />}
      />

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

      <SectionDivider
        label="Exercises"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={String(workout.entries.length)}
      />

      <View style={styles.list}>
        {workout.entries.map((entry) => (
          <ExerciseCard
            key={entry.exerciseId}
            entry={entry}
            exercise={byId.get(entry.exerciseId)}
            basis={measurementBasis(measurements, byId.get(entry.exerciseId)?.measurementKind ?? "")}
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
        onOpenExercise={(id) => {
          setPicking(false);
          router.push(`/gym/exercise/${id}`);
        }}
        onCancel={() => setPicking(false)}
        onConfirm={(ids) => {
          ids.forEach(addExerciseToWorkout);
          setPicking(false);
        }}
      />

    </Screen>
  );
}

interface CardProps {
  entry: WorkoutEntry;
  exercise: Exercise | undefined;
  /** The resolved measurement basis — see `measurementBasis`. */
  basis: MeasurementKind;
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
function ExerciseCard({ entry, exercise, basis, last, onToggle, onOpen }: CardProps) {
  const sets = toWorkoutSets(entry);
  const complete = isEntryComplete(entry);
  const summary = summariseEntry(entry, basis);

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
function ElapsedClock({
  startedAt, pausedAt, pausedMs,
}: {
  startedAt: string;
  pausedAt: string | null;
  pausedMs: number;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    // No point ticking while paused — the number cannot change.
    if (pausedAt) return;

    // Catch up immediately on resume. `now` is still the timestamp from before
    // the pause, while `pausedMs` has already grown by the length of it — so
    // for one tick the elapsed calculation went negative and clamped to zero,
    // which read as the clock restarting from 00:00:00.
    setNow(Date.now());

    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [pausedAt]);

  // Freeze at the moment of pausing, and never count paused time.
  const end = pausedAt ? new Date(pausedAt).getTime() : now;
  const seconds = Math.max(
    0,
    Math.floor((end - new Date(startedAt).getTime() - pausedMs) / 1000),
  );
  return (
    <MatrixClock
      value={formatClock(seconds)}
      dotSize={3}
      gap={1.5}
      color={pausedAt ? colors.gold : colors.accent}
    />
  );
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
  sessionBlock: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    overflow: 'hidden',
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  sessionControls: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  sessionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  pauseButton: { backgroundColor: colors.inset, borderWidth: 1, borderColor: colors.divider },
  pauseLabel: { fontSize: 13.5, fontWeight: '600', color: colors.text },
  finishButton: { backgroundColor: colors.accent },
  finishLabel: { fontSize: 13.5, fontWeight: '600', color: colors.onAccent },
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
