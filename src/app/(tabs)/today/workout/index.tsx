import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, ChartLineUpIcon, CheckIcon, ClipboardTextIcon, PauseIcon,
  PlayIcon, PlusIcon, StopIcon, TimerIcon, TrashIcon, XCircleIcon,
} from 'phosphor-react-native';

import {
  type BuilderSurface, Card, MatrixClock, ProgressBar, RestTimerChip,
  FinishedSessionCard, Screen, ScreenHeader, SectionDivider, WorkoutBuilderHost,
  WorkoutStartScreen,
} from '@/components';
import {
  type LastPerformed, isEntryComplete, measurementBasis, mediaSource, settleWorkoutDay,
  summariseEntry, toWorkoutSets, useExerciseThumbnails, useExercises, useGymActions,
  useLastPerformedAll, useMeasurementOptions, useSessionsOn, useWorkout, useWorkoutTemplates,
  volumeKg,
} from '@/features/gym';
import { useWeightOn } from '@/features/body';
import { useStrings } from '@/i18n';
import { countSets, formatClock, todayKey } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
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
  const styles = useStyles();
  const t = useStrings();
  const words = t.workout.session;

  const router = useRouter();
  const workout = useWorkout();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  /* Read as numbers and written here, so the weight follows the language. */
  const lastPerformed = useLastPerformedAll();
  const {
    removeExerciseFromWorkout, startWorkoutTimer, cancelWorkout,
    pauseWorkout, resumeWorkout, finishWorkout,
  } = useGymActions();
  /**
   * Which way into the session is open, if any.
   *
   * One value where there were three booleans — see `BuilderSurface`. The
   * surfaces themselves, and the selection state they need, live in
   * `WorkoutBuilderHost`; this screen only says which one is up.
   */
  const [surface, setSurface] = useState<BuilderSurface>(null);

  /*
    The third place a day can end: the app left open on this screen past
    midnight never leaves the foreground, so neither the launch nor the
    return to the foreground settles it. Opening the screen does.
  */
  useFocusEffect(useCallback(() => { settleWorkoutDay(); }, []));

  const measurements = useMeasurementOptions();
  /* What a set of pull-ups actually moved today. See `weightOn`. */
  const bodyweight = useWeightOn(todayKey());
  const thumbnails = useExerciseThumbnails();
  /* Sessions already filed today, shown under the one in progress. */
  const finished = useSessionsOn(todayKey());

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  /*
    The three builder surfaces, shared by the empty screen and the running one.

    Rendered from one variable rather than written twice: "add exercises" mid
    session is the same picker as "pick exercises" at the start, and two copies
    would be two things to keep in step.
  */
  /*
    Two screens, two components. Which one you get is the only thing this
    route decides; the builder they share is mounted by both.
  */
  if (workout.entries.length === 0) {
    return (
      <>
        <WorkoutStartScreen onChangeSurface={setSurface} />
        <WorkoutBuilderHost surface={surface} onChangeSurface={setSurface} />
      </>
    );
  }

  const done = workout.entries.filter(isEntryComplete).length;
  const remaining = workout.entries.length - done;
  const totalKg = workout.entries.reduce((sum, entry) => {
    const exercise = byId.get(entry.exerciseId);
    return sum + volumeKg(
      toWorkoutSets(entry),
      measurementBasis(measurements, exercise?.measurementKind ?? ""),
      bodyweight,
    );
  }, 0);

  return (
    <>
    <Screen>
      <ScreenHeader
        variant="page"
        subtitle={words.inProgress(workout.templateName ?? t.workout.untitled)}
        title={t.workout.title}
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
              {workout.pausedAt ? t.workout.paused : words.running}
            </Text>
            {/*
              Keyed on the pause, so a resume mounts a fresh clock whose first
              `now` is the moment of resuming. See the note inside it.
            */}
            <ElapsedClock
              key={workout.pausedAt ?? 'running'}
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
                {workout.pausedAt ? words.resume : words.pause}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.sessionButton, styles.finishButton]}
              onPress={() => { finishWorkout(); router.back(); }}
              accessibilityRole="button"
            >
              <StopIcon size={15} color={colors.onAccent} weight="fill" />
              <Text style={styles.finishLabel}>{words.finish}</Text>
            </Pressable>
          </View>

          {/*
            Quieter than the other two, and separate from them.

            Starting a session and then not doing it is ordinary — the rack
            is taken, the shoulder is complaining — and the only ways out
            were to finish a workout that did not happen or leave it open
            forever. It is a text button rather than a third block because
            the two above are what you press on a normal day, and a
            discard should never be as easy to hit as Finish.
          */}
          <Pressable
            style={styles.cancelSession}
            onPress={() => { cancelWorkout(); router.back(); }}
            accessibilityRole="button"
            accessibilityLabel={words.discardLabel}
          >
            <XCircleIcon size={15} color={colors.warm} />
            <Text style={styles.cancelLabel}>{words.discard}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          style={styles.startSession}
          onPress={startWorkoutTimer}
          accessibilityRole="button"
        >
          <PlayIcon size={15} color={colors.onAccent} weight="fill" />
          <Text style={styles.startSessionLabel}>{words.start}</Text>
        </Pressable>
      )}

      <SectionDivider
        label={words.progress}
        icon={<ChartLineUpIcon size={13} color={colors.textSecondary} />}
      />

      {/*
        The count leads, the bar follows it, and the two facts that are not
        the count are pills underneath.

        It used to be a label reading "3 of 6 done" with the volume set as
        small accent text at the far end of the same line, a bar, and a
        second sentence under that — four things at three sizes competing
        across two rows, none of them the one number you look at.
      */}
      <Card>
        <View style={styles.progressWrap}>
          <View style={styles.progressHead}>
            <Text style={styles.progressCount}>
              {done}
              <Text style={styles.progressOf}>/{workout.entries.length}</Text>
            </Text>
            <Text style={styles.progressWord}>
              {remaining === 0 ? words.allLogged : words.exercisesLogged}
            </Text>
          </View>

          <ProgressBar progress={done / workout.entries.length} />

          <View style={styles.progressStats}>
            <View style={styles.progressPill}>
              <BarbellIcon size={12} color={colors.gold} />
              <Text style={styles.progressPillText}>{t.workout.moved(t.format.kg(totalKg))}</Text>
            </View>
            {remaining > 0 ? (
              <View style={styles.progressPill}>
                <TimerIcon size={12} color={colors.textSecondary} />
                <Text style={styles.progressPillText}>
                  {words.minutesLeft(remaining * MINUTES_PER_EXERCISE)}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Card>

      <SectionDivider
        label={words.exercises}
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={String(workout.entries.length)}
      />

      <View style={styles.list}>
        {workout.entries.map((entry) => (
          <WorkoutRow
            key={entry.exerciseId}
            entry={entry}
            exercise={byId.get(entry.exerciseId)}
            basis={measurementBasis(measurements, byId.get(entry.exerciseId)?.measurementKind ?? "")}
            last={lastPerformed[entry.exerciseId]}
            thumbnail={thumbnails[entry.exerciseId]}
            onOpen={() => router.push(`/today/workout/${entry.exerciseId}`)}
            onRemove={() => removeExerciseFromWorkout(entry.exerciseId)}
          />
        ))}
      </View>

      {/*
        Two ways to grow the day, side by side.

        A template is a list of exercises you already decided went together,
        and the only reason to retype it one at a time is that the screen did
        not offer the list. Picking one here *adds* rather than replaces —
        see `applyTemplate` — so a push day topped up with arms is one
        session, not a restart.
      */}
      {finished.length > 0 ? (
        <>
          <SectionDivider
            label={t.workout.doneToday}
            icon={<CheckIcon size={13} color={colors.accent} weight="bold" />}
            value={String(finished.length)}
            caption={words.doneTodayCaption}
          />
          {finished.map((session, index) => (
            <FinishedSessionCard
              key={`${session.date}-${index}`}
              session={session}
              index={index}
              total={finished.length}
            />
          ))}
          <SectionDivider
            label={words.addToToday}
            icon={<PlusIcon size={13} color={colors.textSecondary} />}
          />
        </>
      ) : null}

      <View style={styles.grow}>
        <Pressable
          style={styles.growButton}
          onPress={() => setSurface('exercises')}
          accessibilityRole="button"
          accessibilityLabel={words.addExercisesLabel}
        >
          <PlusIcon size={15} color={colors.accent} weight="bold" />
          <Text style={styles.growLabel}>{words.addExercises}</Text>
        </Pressable>

        <Pressable
          style={[styles.growButton, templates.length === 0 && styles.growOff]}
          onPress={templates.length === 0 ? undefined : () => setSurface('addTemplate')}
          accessibilityRole="button"
          accessibilityState={{ disabled: templates.length === 0 }}
          accessibilityLabel={words.addTemplateLabel}
        >
          <ClipboardTextIcon size={15} color={colors.accent} />
          <Text style={styles.growLabel}>{words.addTemplate}</Text>
        </Pressable>
      </View>
    </Screen>

    {/*
      Outside Screen: its ScrollView clips offscreen children, and a Modal
      that has been clipped is open with nothing to show.
    */}
    <WorkoutBuilderHost surface={surface} onChangeSurface={setSurface} />
    </>
  );
}

interface CardProps {
  entry: WorkoutEntry;
  exercise: Exercise | undefined;
  /** The resolved measurement basis — see `measurementBasis`. */
  basis: MeasurementKind;
  /** What it did last time, if it has been done before. */
  last: LastPerformed | undefined;
  /** The exercise's first photo, if it has one. */
  thumbnail: string | undefined;
  onOpen: () => void;
  /** Takes it out of today's session, sets and all. */
  onRemove: () => void;
}

/**
 * One exercise in the session.
 *
 * **The same row the muscle-group library uses**, down to the photo: the
 * exercise you picked should look like the exercise you picked. Two lists of
 * the same things in two shapes is how an app stops feeling like one app.
 *
 * **The check circle is gone.** It sat at 44pt beside a row that opens the
 * logger, so the two commonest gestures on this screen were a centimetre
 * apart and meant different things — and marking an exercise done without
 * opening it is the rarer of them by a long way. Done now lives at the foot
 * of the logger, where you are standing when you finish the last set. What
 * replaced it here is the photo, and completion shows in the tint.
 *
 * The subtitle deliberately does NOT list the sets. It carries one fact — how
 * many sets, or what you did last time — and the detail lives one tap away.
 */
function WorkoutRow({
  entry, exercise, basis, last, thumbnail, onOpen, onRemove,
}: CardProps) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.workout.session;

  /*
    Sets, not rows. A set dropped into a second weight is one set in two
    parts, and counting rows said "4 sets logged" above a summary of the same
    work reading "3 sets · 8+4/10/10".
  */
  const setCount = countSets(toWorkoutSets(entry));
  const complete = isEntryComplete(entry);
  const summary = summariseEntry(entry, basis, t);

  const subtitle = setCount > 0
    ? words.setsLogged(setCount)
    : entry.done
      ? words.markedDone
      : last
        ? words.last(words.lastSummary(last.sets, last.reps, t.format.kg(last.topKg)))
        : words.tapToLog;

  return (
    <View style={[styles.card, complete && styles.cardDone]}>
      <Pressable style={styles.body} onPress={onOpen} accessibilityRole="button">
        {thumbnail ? (
          <Image source={mediaSource(thumbnail)} style={styles.thumb} contentFit="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            {complete ? (
              <CheckIcon size={17} color={colors.accent} weight="bold" />
            ) : (
              <BarbellIcon size={17} color={colors.textFaint} />
            )}
          </View>
        )}

        <View style={styles.rowText}>
          <Text style={[styles.name, complete && styles.nameDone]} numberOfLines={1}>
            {exercise?.name ?? t.workout.exercise}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>{subtitle}</Text>
        </View>
      </Pressable>

      {/*
        Done reads in the corner, not in the photo.

        The tick used to be the fallback mark inside the thumbnail — which
        works right up until the exercise has a photo, and then the one
        state the row exists to show is the one thing you cannot see.
      */}
      {complete ? (
        <View style={styles.doneMark}>
          <CheckIcon size={11} color={colors.onAccent} weight="bold" />
        </View>
      ) : null}

      {summary ? (
        <Text style={styles.top}>{summariseTop(summary)}</Text>
      ) : null}

      {/*
        Its own target, away from the row that opens the logger. Removing an
        exercise mid-session is rare and irreversible-ish — the sets go with
        it — so it must not share a gesture with the thing you do every set.
      */}
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        style={styles.remove}
        accessibilityRole="button"
        accessibilityLabel={words.removeFromToday(exercise?.name)}
      >
        <TrashIcon size={15} color={colors.textFaint} />
      </Pressable>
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

    /*
      No catch-up here. On resume `now` would still be the timestamp from
      before the pause while `pausedMs` had already grown by the length of it,
      so for one tick the elapsed time went negative and clamped to zero —
      the clock restarting from 00:00:00. It used to be corrected by setting
      `now` in this effect, one frame late; the parent now keys this component
      on the pause instead, so a resume mounts it with a `now` that is already
      the moment of resuming.
    */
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

const useStyles = makeStyles((t) => ({
  /* --- the empty screen, which is really the builder --- */

  list: { gap: t.spacing.sm },
  progressWrap: { padding: t.spacing.lg, gap: t.spacing.md },
  progressHead: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  progressCount: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -1,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  progressOf: { fontSize: 19, fontWeight: '600', color: t.colors.textFaint },
  progressWord: { ...typography.caption, fontSize: 12.5, color: t.colors.textMuted },
  progressStats: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  progressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
  },
  progressPillText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  startSession: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingVertical: 13,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accent,
  },
  startSessionLabel: { fontSize: 13.5, fontWeight: '600', color: t.colors.onAccent },
  sessionBlock: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    overflow: 'hidden',
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
  sessionControls: {
    flexDirection: 'row',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  sessionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: t.radius.md,
  },
  pauseButton: { backgroundColor: t.colors.inset, borderWidth: 1, borderColor: t.colors.divider },
  pauseLabel: { fontSize: 13.5, fontWeight: '600', color: t.colors.text },
  finishButton: { backgroundColor: t.colors.accent },
  finishLabel: { fontSize: 13.5, fontWeight: '600', color: t.colors.onAccent },
  sessionLabel: { ...typography.row, color: t.colors.text, flex: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    /*
      Both sides. It had a right padding and no left, so the photo sat
      against the card's own border — which was invisible while the row led
      with a 24pt check circle and obvious the moment it led with a 46pt
      image.
    */
    paddingHorizontal: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  cardDone: { backgroundColor: t.colors.inset },
  /*
    A real control, not a grey sentence.

    It was faint caption text reading "Cancel workout · nothing is saved",
    which at that weight looked like a disclaimer rather than something you
    could press. Bordered and warm-tinted now — clearly a button, clearly
    the destructive one, and still quieter than Pause and Finish above it.
  */
  /*
    Sized to its words and centred, not stretched across the card.

    A full-width outlined button reads as a peer of Pause and Finish above
    it, which is exactly what a discard must not be. It also sat against the
    card's bottom edge; the margin gives it the same air the row above has.
  */
  cancelSession: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: t.spacing.lg,
    marginBottom: t.spacing.xs,
    paddingVertical: 9,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.warm + '44',
  },
  cancelLabel: { ...typography.label, fontSize: 13, fontWeight: '600', color: t.colors.warm },
  grow: { flexDirection: 'row', gap: t.spacing.sm },
  growButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
  },
  growOff: { opacity: 0.4 },
  growLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
  /* The same 46pt photo the muscle-group library uses. */
  thumb: {
    width: 46,
    height: 46,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  body: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  doneMark: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  remove: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...typography.row, color: t.colors.text },
  nameDone: { color: t.colors.textSecondary },
  sub: { ...typography.caption, color: t.colors.textMuted },
  top: {
    ...typography.caption,
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
}));
