import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ChartLineUpIcon, CheckCircleIcon, CheckIcon,
  ClipboardTextIcon, PauseIcon, PlayIcon, PlusCircleIcon, PlusIcon,
  StopIcon, TimerIcon, TrashIcon,
} from 'phosphor-react-native';

import {
  BrowseSheet, Button, Card, CardLabel, ExerciseCard, ExerciseDetailHost,
  ExerciseFormSheet, MatrixClock, ProgressBar, RestTimerChip, Screen, ScreenHeader,
  SectionDivider, TemplateCard, TemplateFormSheet,
} from '@/components';
import {
  isEntryComplete, measurementBasis, summariseEntry, toWorkoutSets,
  useAddMeasurementOption, useAddMuscleGroup, useBestWeights, useExercises,
  useGymActions, useLastPerformedAll, useLastSessionSummary, useMeasurementOptions,
  useExerciseThumbnails, useMediaActions, useMuscleGroups, useTemplateActions,
  useWorkout, useWorkoutTemplates, volumeKg,
} from '@/features/gym';
import { useWeightOn } from '@/features/body';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings } from '@/features/settings';
import { formatClock, formatKg, todayKey } from '@/lib';
import { colors, layout, radius, spacing, typography } from '@/theme';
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
    addExercise, startWorkoutFromTemplate, addExerciseToWorkout,
    applyTemplateToWorkout, removeExerciseFromWorkout, startWorkoutTimer,
    pauseWorkout, resumeWorkout, finishWorkout,
  } = useGymActions();
  const { addExerciseMedia } = useMediaActions();
  const settings = useSettings();
  const [picking, setPicking] = useState(false);
  /** Adding a whole template's worth of exercises to a session already going. */
  const [addingTemplate, setAddingTemplate] = useState(false);

  /** Which builder surface is open, or null on the plain screen. */
  const [starting, setStarting] = useState<
    'template' | 'newTemplate' | 'exercises' | 'newExercise' | null
  >(null);
  /** Held until confirmed, so a six-exercise session is one trip, not six. */
  const [selected, setSelected] = useState<string[]>([]);
  /**
   * The exercise being read from inside the picker, if any.
   *
   * Picking something you have not done in a month is a decision you cannot
   * make from a name, and leaving the picker to look it up loses the selection
   * built so far. It opens over the top instead.
   */
  const [reading, setReading] = useState<string | null>(null);

  const measurements = useMeasurementOptions();
  /* What a set of pull-ups actually moved today. See `weightOn`. */
  const bodyweight = useWeightOn(todayKey());
  const thumbnails = useExerciseThumbnails();
  const addMeasurement = useAddMeasurementOption();
  const addGroup = useAddMuscleGroup();
  const { addTemplate, addExerciseToTemplate } = useTemplateActions();
  const togglePin = useTogglePin();
  const pinnedTemplateIds = usePinnedIds('template');
  const pinnedExerciseIds = usePinnedIds('exercise');
  const bestWeights = useBestWeights();
  const lastPerformed = useLastPerformedAll();

  const orderedTemplates = usePinFirst('template', templates);
  const orderedExercises = usePinFirst('exercise', exercises);

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  const shutBuilder = () => { setStarting(null); setSelected([]); };

  /*
    The three builder surfaces, shared by the empty screen and the running one.

    Rendered from one variable rather than written twice: "add exercises" mid
    session is the same picker as "pick exercises" at the start, and two copies
    would be two things to keep in step.
  */
  const builderSheets = (
    <>
      <BrowseSheet
        visible={starting === 'template'}
        title="Start from a template"
        onClose={shutBuilder}
        items={orderedTemplates}
        keyOf={(template) => template.id}
        nameText={(template) => template.name}
        searchText={(template) =>
          [
            template.name,
            template.description,
            ...template.exerciseIds.map((id) => byId.get(id)?.name ?? ''),
          ].join(' ')
        }
        placeholder="Search templates"
        renderItem={(template) => (
          <TemplateCard
            template={template}
            exercisesById={byId}
            defaultRestSeconds={settings.restTimerSeconds}
            pinned={pinnedTemplateIds.includes(template.id)}
            // Tapping the card starts the day. No edit or delete here:
            // choosing is the only job this surface has.
            onOpen={() => { startWorkoutFromTemplate(template.id); shutBuilder(); }}
            onTogglePin={() => togglePin('template', template.id)}
          />
        )}
      />

      <TemplateFormSheet
        key={`workout-template-form-${starting === 'newTemplate' ? 'open' : 'shut'}`}
        visible={starting === 'newTemplate'}
        template={null}
        defaultRestSeconds={settings.restTimerSeconds}
        exercises={orderedExercises}
        groups={groups}
        onNewExercise={() => setStarting('newExercise')}
        onClose={shutBuilder}
        onSave={({ exerciseIds, ...fields }) => {
          const id = addTemplate(fields);
          exerciseIds.forEach((exerciseId) => addExerciseToTemplate(id, exerciseId));
          /*
            Straight into the session it just described. The form asks what
            goes in the day now, so there is nothing left to collect — and a
            template made here was made to be used today.
          */
          startWorkoutFromTemplate(id);
          shutBuilder();
        }}
      />

      {/*
        A window, not a page.

        Picking exercises is a step inside starting a session, not somewhere
        you go — and as a full-screen push it covered the workout it was adding
        to. It takes the height of what is in it: an empty library is a small
        window, and a long list fills the screen.
      */}
      <BrowseSheet
        window
        visible={(starting === 'exercises' || picking) && !reading}
        title="Pick exercises"
        onClose={() => { setPicking(false); setSelected([]); shutBuilder(); }}
        items={orderedExercises.filter(
          (exercise) => !workout.entries.some((entry) => entry.exerciseId === exercise.id),
        )}
        keyOf={(exercise) => exercise.id}
        nameText={(exercise) => exercise.name}
        searchText={(exercise) =>
          `${exercise.name} ${exercise.equipment ?? ''} ${
            groups.find((group) => group.id === exercise.muscleGroupId)?.name ?? ''
          }`
        }
        placeholder="Search exercises"
        emptyHint="Nothing matches. Add one with the button beside the search."
        emptyIcon={<BarbellIcon size={24} color={colors.textFaint} />}
        /*
          Beside the search, because the moment you find out an exercise is
          missing is while looking for it — and the search box is where you
          just found that out.
        */
        action={
          <Pressable
            style={styles.searchAdd}
            onPress={() => setStarting('newExercise')}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Create a new exercise"
          >
            <PlusIcon size={16} color={colors.accent} weight="bold" />
          </Pressable>
        }
        renderItem={(exercise) => (
          <ExerciseCard
            exercise={exercise}
            pinned={pinnedExerciseIds.includes(exercise.id)}
            last={lastPerformed[exercise.id]}
            bestKg={bestWeights[exercise.id] ?? 0}
            // The card opens the exercise; the control on the right takes it.
            // Reading and choosing were fighting over the same tap.
            onOpen={() => setReading(exercise.id)}
            onTogglePin={() => togglePin('exercise', exercise.id)}
            onDelete={() =>
              setSelected((current) =>
                current.includes(exercise.id)
                  ? current.filter((id) => id !== exercise.id)
                  : [...current, exercise.id],
              )
            }
            deleteVerb={selected.includes(exercise.id) ? 'Remove from today,' : 'Add to today,'}
            deleteIcon={
              selected.includes(exercise.id) ? (
                <CheckCircleIcon size={19} color={colors.accent} weight="fill" />
              ) : (
                <PlusCircleIcon size={19} color={colors.textMuted} />
              )
            }
          />
        )}
        footer={
          <>
            <Button
              variant="secondary"
              label="Cancel"
              onPress={() => { setPicking(false); setSelected([]); shutBuilder(); }}
              style={styles.footerAction}
            />
            <Button
              label={selected.length === 0 ? 'Done' : `Done · ${selected.length}`}
              onPress={() => {
                if (selected.length === 0) return;
                selected.forEach(addExerciseToWorkout);
                setSelected([]);
                setPicking(false);
                shutBuilder();
              }}
              style={[styles.footerAction, selected.length === 0 && styles.footerOff]}
            />
          </>
        }
      />

      {/*
        Read an exercise without losing the selection behind it. Editing from
        here is deliberately not offered: this is a picker, and the library is
        managed in Settings.
      */}
      <ExerciseDetailHost
        visible={reading !== null}
        exerciseId={reading}
        onClose={() => setReading(null)}
        onEdit={() => setReading(null)}
      />

      {/*
        Reachable from inside the picker, because the moment you discover an
        exercise is missing is while looking for it.
      */}
      <ExerciseFormSheet
        key={`workout-exercise-form-${starting === 'newExercise' ? 'open' : 'shut'}`}
        visible={starting === 'newExercise'}
        exercise={null}
        groups={groups}
        onAddGroup={addGroup}
        measurementOptions={measurements}
        onAddMeasurement={addMeasurement}
        media={[]}
        onAddMedia={() => {}}
        onRemoveMedia={() => {}}
        onClose={() => setStarting('exercises')}
        onSave={(values, staged) => {
          const id = addExercise(values);
          // Media picked before the exercise existed lands here — see the note
          // in `ExerciseFormSheet`.
          staged?.forEach((item) => addExerciseMedia(id, item.kind, item.uri));
          // Pre-selected, because creating it here means you want it today.
          setSelected((current) => [...current, id]);
          setStarting('exercises');
        }}
      />
    </>
  );

  /*
    The empty screen is the builder, not an apology for being empty.

    It used to open on an EmptyState card followed by one button per template,
    which meant the number of ways to start grew with the library and the
    "just pick some exercises" route was a dashed afterthought at the bottom.
    There are exactly three ways to begin a session, so there are three
    buttons, and each one opens the surface that does that job properly.
  */
  if (workout.entries.length === 0) {
    return (
      <>
        <Screen>
          <ScreenHeader variant="page" subtitle="Today" title="Today's workout" />

          <View style={styles.intro}>
            <View style={styles.introIcon}>
              <BarbellIcon size={26} color={colors.accent} />
            </View>
            <Text style={styles.introTitle}>Nothing planned yet</Text>
            <Text style={styles.introBody}>
              Let&apos;s build today&apos;s workout. Start from a day you have
              saved, write a new one, or just pick the exercises you feel like
              doing.
            </Text>
          </View>

          <SectionDivider
            label="How to start"
            icon={<PlayIcon size={13} color={colors.textSecondary} />}
          />

          <Mode
            icon={<ClipboardTextIcon size={20} color={colors.accent} />}
            title="Use a template"
            sub={
              templates.length === 0
                ? 'You have not saved any days yet'
                : `${templates.length} saved · ${templates.map((t) => t.name).join(' · ')}`
            }
            disabled={templates.length === 0}
            onPress={() => setStarting('template')}
          />

          <Mode
            icon={<PlusIcon size={20} color={colors.accent} />}
            title="Create a template"
            sub="Write a day you can repeat, then start it"
            onPress={() => setStarting('newTemplate')}
          />

          <Mode
            icon={<BarbellIcon size={20} color={colors.accent} />}
            title="Pick exercises"
            sub="Choose what you feel like doing, today only"
            onPress={() => setStarting('exercises')}
          />

          <Text style={styles.introNote}>
            Nothing is saved as a template unless you ask for it — picking
            exercises builds today&apos;s session and nothing else.
          </Text>
        </Screen>

        {builderSheets}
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
          <WorkoutRow
            key={entry.exerciseId}
            entry={entry}
            exercise={byId.get(entry.exerciseId)}
            basis={measurementBasis(measurements, byId.get(entry.exerciseId)?.measurementKind ?? "")}
            last={lastSessionSummary[entry.exerciseId]}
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
      <View style={styles.grow}>
        <Pressable
          style={styles.growButton}
          onPress={() => setPicking(true)}
          accessibilityRole="button"
        >
          <PlusIcon size={15} color={colors.accent} weight="bold" />
          <Text style={styles.growLabel}>Add exercises</Text>
        </Pressable>

        <Pressable
          style={[styles.growButton, templates.length === 0 && styles.growOff]}
          onPress={templates.length === 0 ? undefined : () => setAddingTemplate(true)}
          accessibilityRole="button"
          accessibilityState={{ disabled: templates.length === 0 }}
        >
          <ClipboardTextIcon size={15} color={colors.accent} />
          <Text style={styles.growLabel}>Add a template</Text>
        </Pressable>
      </View>
    </Screen>

    {/*
      Outside Screen: its ScrollView clips offscreen children, and a Modal
      that has been clipped is open with nothing to show.
    */}
    {builderSheets}

    <BrowseSheet
      window
      size="tall"
      visible={addingTemplate}
      title="Add a template"
      onClose={() => setAddingTemplate(false)}
      items={orderedTemplates}
      keyOf={(template) => template.id}
      nameText={(template) => template.name}
      searchText={(template) =>
        [
          template.name,
          template.description,
          ...template.exerciseIds.map((id) => byId.get(id)?.name ?? ''),
        ].join(' ')
      }
      placeholder="Search templates"
      emptyHint="No templates match that."
      renderItem={(template) => (
        <TemplateCard
          template={template}
          exercisesById={byId}
          defaultRestSeconds={settings.restTimerSeconds}
          pinned={pinnedTemplateIds.includes(template.id)}
          onOpen={() => {
            applyTemplateToWorkout(template.id);
            setAddingTemplate(false);
          }}
          onTogglePin={() => togglePin('template', template.id)}
        />
      )}
    />
    </>
  );
}

/** One way to begin a session. A row, because the three are peers. */
function Mode({
  icon, title, sub, disabled, onPress,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Card>
      <Pressable
        style={({ pressed }) => [
          styles.mode,
          disabled && styles.modeOff,
          pressed && !disabled && styles.modePressed,
        ]}
        onPress={disabled ? undefined : onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${sub}`}
        accessibilityState={{ disabled }}
      >
        <View style={styles.modeIcon}>{icon}</View>
        <View style={styles.modeText}>
          <Text style={styles.modeTitle}>{title}</Text>
          <Text style={styles.modeSub} numberOfLines={2}>{sub}</Text>
        </View>
        <CaretRightIcon size={15} color={colors.textFaint} />
      </Pressable>
    </Card>
  );
}

interface CardProps {
  entry: WorkoutEntry;
  exercise: Exercise | undefined;
  /** The resolved measurement basis — see `measurementBasis`. */
  basis: MeasurementKind;
  last: string | undefined;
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
      <Pressable style={styles.body} onPress={onOpen} accessibilityRole="button">
        {thumbnail ? (
          <Image source={{ uri: thumbnail }} style={styles.thumb} resizeMode="cover" />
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
            {exercise?.name ?? 'Exercise'}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>{subtitle}</Text>
        </View>
      </Pressable>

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
        accessibilityLabel={`Remove ${exercise?.name ?? 'exercise'} from today`}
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
  /* --- the empty screen, which is really the builder --- */
  intro: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  introIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    marginBottom: spacing.xs,
  },
  introTitle: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.text,
  },
  introBody: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: spacing.lg,
  },
  introNote: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  modeOff: { opacity: 0.4 },
  modePressed: { opacity: 0.7 },
  modeIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  modeText: { flex: 1, gap: 2 },
  modeTitle: { ...typography.row, fontWeight: '600', color: colors.text },
  modeSub: { ...typography.caption, fontSize: 12, color: colors.textMuted, lineHeight: 15 },
  footerAction: { flex: 1 },
  /* Square, and exactly as tall as the search field it stands beside. */
  searchAdd: {
    width: layout.searchOuter,
    height: layout.searchOuter,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '66',
  },
  footerOff: { opacity: 0.4 },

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
  grow: { flexDirection: 'row', gap: spacing.sm },
  growButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  growOff: { opacity: 0.4 },
  growLabel: { ...typography.label, fontWeight: '600', color: colors.accent },
  /* The same 46pt photo the muscle-group library uses. */
  thumb: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
  },
  body: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  remove: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...typography.row, color: colors.text },
  nameDone: { color: colors.textSecondary },
  sub: { ...typography.caption, color: colors.textMuted },
  top: {
    ...typography.caption,
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
