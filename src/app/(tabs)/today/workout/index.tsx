import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CheckIcon, ClipboardTextIcon, PauseIcon,
  PlayIcon, PlusIcon, TrashIcon, XIcon,
} from 'phosphor-react-native';

import {
  type BuilderSurface, MatrixClock, PressableScale, RestTimerChip,
  FinishedSessionCard, Screen, ScreenHeader, SectionDivider, WorkoutBuilderHost,
  WorkoutStartScreen,
} from '@/components';
import {
  type LastPerformed, isEntryComplete, measurementBasis, mediaSource, settleWorkoutDay,
  summariseEntry, toWorkoutSets, useExerciseThumbnails, useExercises, useGymActions,
  useLastPerformedAll, useMeasurementOptions, useSessionsOn, useWorkout, useWorkoutTemplates,
} from '@/features/gym';
import { useStrings } from '@/i18n';
import { countSets, formatClock, todayKey } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise, MeasurementKind, WorkoutEntry } from '@/types';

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

  /*
    Asks first. One tap used to throw away every set of the session, and the
    button is now a full-size target beside Finish, so a slip is easy.
  */
  const confirmDiscard = () => {
    Alert.alert(words.discardTitle, words.discardBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: words.discard,
        style: 'destructive',
        onPress: () => { cancelWorkout(); router.back(); },
      },
    ]);
  };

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
        One card for the running session, with the clock as its centre.

        A small status pill, the clock large under it, and the three things you
        can do with a session as round buttons. Finish is the biggest and
        haloed, because it is how a normal day ends. Pause and Resume are one
        slot that changes shape. Discard is the smallest, outlined in the warm
        colour, at the far edge, and it asks before it throws a session away,
        because one tap would otherwise wipe every set. Before a session starts
        this slot is a single Start button instead.
      */}
      {workout.startedAt ? (
        <View style={styles.sessionCard}>
          <View style={styles.statusPill}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: workout.pausedAt ? colors.gold : colors.accent },
              ]}
            />
            <Text style={styles.statusLabel}>
              {workout.pausedAt ? t.workout.paused : words.running}
            </Text>
          </View>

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

          <View style={styles.controls}>
            <SessionControl
              label={words.discard}
              accessibilityLabel={words.discardLabel}
              size={50}
              fill="transparent"
              ring={colors.warm + '66'}
              labelColor={colors.warm}
              onPress={confirmDiscard}
            >
              <XIcon size={20} color={colors.warm} weight="bold" />
            </SessionControl>

            <SessionControl
              label={words.finish}
              size={62}
              fill={colors.accent}
              ring={colors.accent}
              halo={colors.accentMuted}
              labelColor={colors.text}
              onPress={() => { finishWorkout(); router.back(); }}
            >
              <CheckIcon size={28} color={colors.onAccent} weight="bold" />
            </SessionControl>

            <SessionControl
              label={workout.pausedAt ? words.resume : words.pause}
              size={50}
              fill={colors.inset}
              ring={workout.pausedAt ? colors.gold + '99' : colors.divider}
              labelColor={colors.textSecondary}
              onPress={workout.pausedAt ? resumeWorkout : pauseWorkout}
            >
              {workout.pausedAt ? (
                <PlayIcon size={20} color={colors.gold} weight="fill" />
              ) : (
                <PauseIcon size={20} color={colors.text} weight="fill" />
              )}
            </SessionControl>
          </View>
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

      {/*
        Just the count and a segmented bar, with no card around them.

        The count leads, centred, and the bar has one segment per exercise,
        filled as each is logged. A continuous bar at 0% was a dark track on a
        dark page and looked empty rather than "nothing yet"; segments are
        always visible, and they show which exercises are done, not only how
        many. The volume and "minutes left" pills are gone: the first repeated
        what the finished session shows, and the second was a guess.
      */}
      <View style={styles.progress}>
        <View style={styles.progressHead}>
          <Text style={styles.progressCount}>
            {done}
            <Text style={styles.progressOf}>/{workout.entries.length}</Text>
          </Text>
          <Text style={styles.progressWord}>
            {remaining === 0 ? words.allLogged : words.exercisesLogged}
          </Text>
        </View>
        <SessionProgress entries={workout.entries} />
      </View>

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

interface SessionControlProps {
  label: string;
  /** Read by a screen reader instead of the visible label, when that is too short to say it. */
  accessibilityLabel?: string;
  /** Diameter of the round button. */
  size: number;
  fill: string;
  ring: string;
  labelColor: string;
  /** A soft ring around the button, for the one that matters most. */
  halo?: string;
  onPress: () => void;
  /** The icon. */
  children: ReactNode;
}

/**
 * One round control of the running session, with its word under it.
 *
 * Every control sits in the same 76pt slot whatever its own size, so the three
 * words line up on one line and each tap target stays comfortably large even
 * when the button itself is small.
 */
function SessionControl({
  label, accessibilityLabel, size, fill, ring, labelColor, halo, onPress, children,
}: SessionControlProps) {
  const styles = useStyles();

  return (
    <PressableScale
      style={styles.control}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <View style={[styles.slot, halo ? { backgroundColor: halo } : null]}>
        <View
          style={[
            styles.disc,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: fill,
              borderColor: ring,
            },
          ]}
        >
          {children}
        </View>
      </View>
      <Text style={[styles.controlLabel, { color: labelColor }]} numberOfLines={2}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * One segment per exercise, in the accent once it is logged.
 *
 * Empty segments are a quiet tint of the accent rather than the inset colour:
 * inset is almost the page colour, so an untouched bar read as nothing at all.
 */
function SessionProgress({ entries }: { entries: WorkoutEntry[] }) {
  const styles = useStyles();

  return (
    <View
      style={styles.segments}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {entries.map((entry) => (
        <View
          key={entry.exerciseId}
          style={[styles.segment, isEntryComplete(entry) && styles.segmentDone]}
        />
      ))}
    </View>
  );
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
      dotSize={4}
      gap={2}
      color={pausedAt ? colors.gold : colors.accent}
    />
  );
}

const useStyles = makeStyles((t) => ({
  /* --- the empty screen, which is really the builder --- */

  list: { gap: t.spacing.sm },
  progress: { gap: t.spacing.md, paddingVertical: t.spacing.xs },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: t.spacing.sm,
  },
  progressCount: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -1,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  progressOf: { fontSize: 19, fontWeight: '600', color: t.colors.textFaint },
  progressWord: { ...typography.caption, fontSize: 12.5, color: t.colors.textMuted },
  segments: { flexDirection: 'row', gap: t.spacing.xs },
  segment: {
    flex: 1,
    height: 8,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentMuted,
  },
  segmentDone: { backgroundColor: t.colors.accent },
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
  sessionCard: {
    alignItems: 'center',
    gap: t.spacing.xl,
    padding: t.spacing.xl,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '600',
    color: t.colors.textSecondary,
  },
  controls: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  /* A third of the row each, so a label can use the room it is given at any text size. */
  control: { flex: 1, alignItems: 'center', gap: 6 },
  slot: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  controlLabel: {
    ...typography.label,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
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
