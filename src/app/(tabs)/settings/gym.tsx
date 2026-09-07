import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  CaretRightIcon, ClipboardTextIcon, MinusIcon, PlusIcon,
  SquaresFourIcon, TimerIcon,
} from 'phosphor-react-native';

import {
  AddButton, BrowseSheet, Card, CardLabel, EmptyState, ExerciseCard,
  ExerciseDetailSheet, ExerciseFormSheet, ExercisePicker, MuscleGroupsSheet,
  Screen, ScreenHeader, SectionDivider, SessionDetailSheet, TemplateCard,
  TemplateDetailSheet, TemplateFormSheet, TextField, UndoBar,
} from '@/components';
import {
  measurementBasis, useAddMeasurementOption, useAddMuscleGroup, useBestWeights,
  useExercise, useExerciseHistory, useExerciseMedia, useExercises,
  useExercisesByGroup, useExerciseCounts, useGymActions, useLastPerformedAll,
  useMeasurementOptions, useMediaActions, useMoveMuscleGroup, useMuscleGroups,
  useTemplateActions, useTemplateHistory, useWorkoutTemplates,
} from '@/features/gym';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { parseNumber } from '@/lib';
import { categoryColors, colors, radius, spacing, typography } from '@/theme';
import type { Exercise, WorkoutTemplate } from '@/types';

/**
 * How many of each section is shown before "See all".
 *
 * Three, not five as on Foods & Meals: the seven muscle groups are a fixed
 * list you already know, so the preview is there to say what the section *is*,
 * not to be browsed. Templates follow it so the two sections keep the same
 * rhythm down the page.
 */
const PREVIEW = 3;

/** One tap of the stepper. Rest is adjusted in fives, never in ones. */
const REST_STEP_SECONDS = 5;
/** Zero is no rest; longer than an hour is not a rest. */
const REST_MIN_SECONDS = 0;
const REST_MAX_SECONDS = 60 * 60;

/**
 * One window's state: what it is showing, whether it is up, and how many
 * times it has been opened. `subject` outlives `open` so the sheet still has
 * something to render while it slides away; `opens` is what its `key` is built
 * from, so every open is a fresh mount.
 */
interface Sheet<T> {
  subject: T | null;
  open: boolean;
  opens: number;
}

const CLOSED = { subject: null, open: false, opens: 0 };

/**
 * `settings-gym` — templates, the rest timer, and the exercise library.
 *
 * Three sections separated by rules rather than stacked in cards, the same way
 * Foods & Meals separates ingredients from recipes: a `SectionDivider` reads as
 * a chapter break, where a card would imply the section is a peer of the cards
 * inside it.
 *
 * Everything here is a **preview**. Three templates, three groups, and a way
 * into the full list. The full lists, and every form, open as a window over the
 * top rather than expanding in place — a card that unfolds into an editor
 * pushes everything below it down the screen and loses your place.
 */
export default function GymSettingsScreen() {

  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const bestWeights = useBestWeights();
  const lastPerformed = useLastPerformedAll();
  const moveGroup = useMoveMuscleGroup();
  const measurementOptions = useMeasurementOptions();
  const addGroup = useAddMuscleGroup();
  const addMeasurement = useAddMeasurementOption();
  const settings = useSettings();
  const updateSettings = useUpdateSettings();

  const {
    addExercise, updateExercise, archiveExercise, restoreExercise,
  } = useGymActions();
  const {
    addTemplate, updateTemplate, deleteTemplate, restoreTemplate,
    addExerciseToTemplate, removeExerciseFromTemplate,
  } = useTemplateActions();
  const togglePin = useTogglePin();

  // Favourites first, here and in the browse windows. This is the point of
  // pinning: the day you run twice a week should not be fifth.
  const orderedTemplates = usePinFirst('template', templates);
  const pinnedTemplateIds = usePinnedIds('template');
  const pinnedExerciseIds = usePinnedIds('exercise');

  const [browsingTemplates, setBrowsingTemplates] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  /*
    These three hold an *id* rather than the object, and keep holding it while
    the sheet closes.

    The id, because the sheet then reflects an edit the moment it is saved —
    holding the object would show the name it had when the sheet was opened.
    And it outlives `open` because a sheet whose subject is cleared on dismiss
    blanks itself and then animates an empty screen away.
  */
  const [groupSheet, setGroupSheet] = useState<Sheet<string>>(CLOSED);
  const [detail, setDetail] = useState<Sheet<string>>(CLOSED);
  const [templateForm, setTemplateForm] = useState<Sheet<WorkoutTemplate | 'new'>>(CLOSED);
  /*
    Exercises open here rather than pushing a route.

    They used to navigate to the Gym tab's own screen, which threw away the
    settings screen you were in the middle of and came back to the wrong tab.
    Everything reachable from this page is a window over it.
  */
  const [exerciseSheet, setExerciseSheet] = useState<Sheet<string>>(CLOSED);
  const [exerciseForm, setExerciseForm] = useState<Sheet<string | 'new'>>(CLOSED);
  const [sessionDate, setSessionDate] = useState<string | null>(null);

  const openGroup = groups.find((group) => group.id === groupSheet.subject) ?? null;
  const groupExercises = useExercisesByGroup(groupSheet.subject ?? '');
  const orderedGroupExercises = usePinFirst('exercise', groupExercises);

  const openTemplate = templates.find((template) => template.id === detail.subject) ?? null;
  const templateHistory = useTemplateHistory(openTemplate?.name);

  /*
    Whichever exercise is being read or edited. Both sheets share one library
    lookup, and the form's subject is `'new'` when adding — in which case there
    is no exercise to find and `useExercise` is handed undefined.
  */
  const formSubjectId = exerciseForm.subject === 'new' ? undefined : exerciseForm.subject ?? undefined;
  const readExerciseId = exerciseSheet.subject ?? undefined;
  const readExercise = useExercise(readExerciseId);
  const formExercise = useExercise(formSubjectId);
  const readMedia = useExerciseMedia(readExerciseId);
  const formMedia = useExerciseMedia(formSubjectId);
  const readHistory = useExerciseHistory(readExerciseId);
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();

  const openSession = readHistory.find((entry) => entry.date === sessionDate) ?? null;

  /*
    React Native does not reliably support two mounted `Modal`s at once, so a
    sheet hides itself whenever another opens on top of it. Hidden, not
    unmounted: the search query and scroll position survive the trip.
  */
  const exercisesOpen = groupSheet.open;
  const formOpen = templateForm.open;
  const detailOpen = detail.open;
  const exerciseOpen = exerciseSheet.open;
  const exerciseFormOpen = exerciseForm.open;
  const sessionOpen = sessionDate !== null;
  /* Anything in the exercise stack covers every template and group surface. */
  const overExercise = exerciseOpen || exerciseFormOpen || sessionOpen;

  const openDetail = (templateId: string) =>
    setDetail((current) => ({ subject: templateId, open: true, opens: current.opens + 1 }));
  const openGroupSheet = (groupId: string) =>
    setGroupSheet((current) => ({ subject: groupId, open: true, opens: current.opens + 1 }));
  const openExercise = (exerciseId: string) =>
    setExerciseSheet((current) => ({ subject: exerciseId, open: true, opens: current.opens + 1 }));
  const openExerciseForm = (subject: string | 'new') =>
    setExerciseForm((current) => ({ subject, open: true, opens: current.opens + 1 }));
  const shut = <T,>(set: (next: (current: Sheet<T>) => Sheet<T>) => void) =>
    set((current) => ({ ...current, open: false }));

  /*
    Delete happens on the tap. No "are you sure?".

    A confirm dialog charges a tap on every deliberate delete to catch the rare
    accidental one, and asks before you can see what happens. Deleting and
    offering the way back for five seconds costs nothing until it is needed.
  */
  const [undo, setUndo] = useState<{ message: string; restore: () => void } | null>(null);

  const restSeconds = settings.restTimerSeconds;

  const setRest = (text: string) => {
    const seconds = parseNumber(text);
    if (seconds === null) return;
    updateSettings({
      restTimerSeconds: Math.min(Math.max(Math.round(seconds), REST_MIN_SECONDS), REST_MAX_SECONDS),
    });
  };

  const nudgeRest = (by: number) => setRest(String(restSeconds + by));

  const deleteExercise = (exercise: Exercise) => {
    // Snapshot the templates holding it *before* archiving, which strips it
    // out of all of them. Without this the undo brings back an exercise that
    // has quietly fallen out of every day it belonged to.
    const templateIds = templates
      .filter((template) => template.exerciseIds.includes(exercise.id))
      .map((template) => template.id);

    archiveExercise(exercise.id);
    setUndo({
      message: `${exercise.name} removed`,
      restore: () => restoreExercise(exercise.id, templateIds),
    });
  };

  const removeTemplate = (template: WorkoutTemplate) => {
    const index = templates.indexOf(template);
    deleteTemplate(template.id);
    setUndo({
      message: `${template.name} deleted`,
      restore: () => restoreTemplate(template, index),
    });
  };

  const saveTemplate = (values: {
    name: string;
    description: string;
    restSeconds: number | null;
    plannedMinutes: number | null;
  }) => {
    const target = templateForm.subject;
    if (target && target !== 'new') updateTemplate(target.id, values);
    else addTemplate(values);
    setTemplateForm((current) => ({ ...current, open: false }));
  };

  const exercisesById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  const renderTemplate = (template: WorkoutTemplate) => (
    <TemplateCard
      key={template.id}
      template={template}
      exercisesById={exercisesById}
      defaultRestSeconds={restSeconds}
      pinned={pinnedTemplateIds.includes(template.id)}
      // Reading and editing are different intentions: the body opens the
      // template to be read, the pencil opens the form that changes it.
      onOpen={() => openDetail(template.id)}
      onTogglePin={() => togglePin('template', template.id)}
      onEdit={() => setTemplateForm((c) => ({ subject: template, open: true, opens: c.opens + 1 }))}
      onDelete={() => removeTemplate(template)}
    />
  );

  const renderExercise = (exercise: Exercise) => (
    <ExerciseCard
      key={exercise.id}
      exercise={exercise}
      pinned={pinnedExerciseIds.includes(exercise.id)}
      last={lastPerformed[exercise.id]}
      bestKg={bestWeights[exercise.id] ?? 0}
      onOpen={() => openExercise(exercise.id)}
      onTogglePin={() => togglePin('exercise', exercise.id)}
      onEdit={() => openExerciseForm(exercise.id)}
      onDelete={() => deleteExercise(exercise)}
    />
  );

  return (
    <>
      <Screen>
        <ScreenHeader
          variant="page"
          title="Gym"
          subtitle={`Settings · ${templates.length} template${templates.length === 1 ? '' : 's'} · ${exercises.length} exercises`}
        />

        {/* -------------------------------------------------------- templates */}

        <SectionDivider
          label="Workout templates"
          icon={<ClipboardTextIcon size={13} color={colors.textSecondary} />}
          value={templates.length > 0 ? String(templates.length) : undefined}
        />

        {templates.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ClipboardTextIcon size={28} color={colors.textFaint} />}
              title="No templates yet"
              hint="A template is a session you repeat — the exercises, the order, and how long you rest."
            />
          </Card>
        ) : null}

        {orderedTemplates.slice(0, PREVIEW).map((template) => renderTemplate(template))}

        {templates.length > PREVIEW ? (
          <SeeAll
            label={`See all ${templates.length} templates`}
            onPress={() => setBrowsingTemplates(true)}
          />
        ) : null}

        <AddButton
          label="Add template"
          onPress={() => setTemplateForm((c) => ({ subject: 'new', open: true, opens: c.opens + 1 }))}
        />

        {/* ------------------------------------------------------- rest timer */}

        <SectionDivider
          label="Rest timer"
          icon={<TimerIcon size={13} color={colors.textSecondary} />}
        />

        <Card>
          <CardLabel>Between sets</CardLabel>
          <View style={styles.rest}>
            <Stepper
              icon={<MinusIcon size={16} color={colors.accent} weight="bold" />}
              onPress={() => nudgeRest(-REST_STEP_SECONDS)}
              disabled={restSeconds <= REST_MIN_SECONDS}
              label={`${REST_STEP_SECONDS} seconds less rest`}
            />

            <View style={styles.restBox}>
              <TextField
                style={styles.restInput}
                value={String(restSeconds)}
                onChangeText={setRest}
                keyboardType="number-pad"
                selectTextOnFocus
                accessibilityLabel="Default rest in seconds"
              />
              <Text style={styles.restUnit}>seconds</Text>
            </View>

            <Stepper
              icon={<PlusIcon size={16} color={colors.accent} weight="bold" />}
              onPress={() => nudgeRest(REST_STEP_SECONDS)}
              disabled={restSeconds >= REST_MAX_SECONDS}
              label={`${REST_STEP_SECONDS} seconds more rest`}
            />
          </View>
          <Text style={styles.restHint}>
            Counts down after every set and keeps running while you move between
            tabs. A template can override it for one day.
          </Text>
        </Card>

        {/* ----------------------------------------------- groups & exercises */}

        <SectionDivider
          label="Muscle groups"
          icon={<SquaresFourIcon size={13} color={colors.textSecondary} />}
          value={String(groups.length)}
        />

        {groups.slice(0, PREVIEW).map((group, index) => (
          <GroupRow
            key={group.id}
            name={group.name}
            count={counts[group.id] ?? 0}
            colour={categoryColors[index % categoryColors.length]}
            onPress={() => openGroupSheet(group.id)}
          />
        ))}

        <SeeAll
          label={`See all ${groups.length} groups`}
          onPress={() => setGroupsOpen(true)}
        />

        <Text style={styles.note}>
          The seven groups are a starting point, not a fixed list — add your own
          while creating an exercise. Deleting an exercise archives it, so the
          sets you logged against it survive.
        </Text>
      </Screen>

      {/*
        Outside Screen: its ScrollView clips offscreen children away, and a
        Modal that has been clipped is open with nothing to show.
      */}

      <BrowseSheet
        visible={browsingTemplates && !formOpen && !detailOpen && !overExercise}
        title="All templates"
        onClose={() => setBrowsingTemplates(false)}
        items={orderedTemplates}
        keyOf={(template) => template.id}
        // Searchable by what is in it, not only what it is called — you
        // remember the one with the deadlifts before you remember its name.
        nameText={(template) => template.name}
        searchText={(template) =>
          [
            template.name,
            template.description,
            ...template.exerciseIds.map((id) => exercisesById.get(id)?.name ?? ''),
          ].join(' ')
        }
        renderItem={(template) => renderTemplate(template)}
        placeholder="Search templates or exercises"
      />

      <MuscleGroupsSheet
        visible={groupsOpen && !exercisesOpen && !overExercise}
        onClose={() => setGroupsOpen(false)}
        groups={groups}
        counts={counts}
        onSelect={openGroupSheet}
        onMove={moveGroup}
      />

      <BrowseSheet
        visible={exercisesOpen && !overExercise}
        title={openGroup?.name ?? 'Exercises'}
        onClose={() => setGroupSheet((current) => ({ ...current, open: false }))}
        items={orderedGroupExercises}
        keyOf={(exercise) => exercise.id}
        nameText={(exercise) => exercise.name}
        searchText={(exercise) => `${exercise.name} ${exercise.equipment ?? ''}`}
        renderItem={(exercise) => renderExercise(exercise)}
        placeholder="Search exercises"
        emptyHint="No exercise in this group matches that."
      />

      {/*
        Keyed per open, so edit mode does not leak from one template to the
        next. The key is stable while the sheet is merely *hidden* under the
        picker or the form, so a trip to add exercises comes back still
        editing — which is the whole reason you went.
      */}
      <TemplateDetailSheet
        key={`template-detail-${detail.opens}`}
        visible={detailOpen && !formOpen && !pickerOpen && !overExercise}
        template={openTemplate}
        exercisesById={exercisesById}
        defaultRestSeconds={restSeconds}
        history={templateHistory}
        pinnedExerciseIds={pinnedExerciseIds}
        lastPerformed={lastPerformed}
        bestWeights={bestWeights}
        onClose={() => setDetail((current) => ({ ...current, open: false }))}
        onEditDetails={() => {
          if (openTemplate) {
            setTemplateForm((c) => ({ subject: openTemplate, open: true, opens: c.opens + 1 }));
          }
        }}
        onOpenExercise={openExercise}
        onEditExercise={openExerciseForm}
        onTogglePinExercise={(exerciseId) => togglePin('exercise', exerciseId)}
        onRemoveExercise={(exerciseId) => {
          if (!openTemplate) return;
          const exercise = exercisesById.get(exerciseId);
          removeExerciseFromTemplate(openTemplate.id, exerciseId);
          setUndo({
            message: `${exercise?.name ?? 'Exercise'} removed from ${openTemplate.name}`,
            restore: () => addExerciseToTemplate(openTemplate.id, exerciseId),
          });
        }}
        onAddExercises={() => setPickerOpen(true)}
      />

      <ExercisePicker
        visible={pickerOpen && !overExercise}
        exercises={exercises}
        groups={groups}
        excludeIds={openTemplate?.exerciseIds ?? []}
        onCancel={() => setPickerOpen(false)}
        onConfirm={(ids) => {
          if (openTemplate) {
            for (const exerciseId of ids) addExerciseToTemplate(openTemplate.id, exerciseId);
          }
          setPickerOpen(false);
        }}
        onOpenExercise={openExercise}
      />

      <TemplateFormSheet
        key={`template-form-${templateForm.opens}`}
        visible={formOpen}
        template={templateForm.subject === 'new' ? null : templateForm.subject}
        defaultRestSeconds={restSeconds}
        onClose={() => shut(setTemplateForm)}
        onSave={saveTemplate}
      />

      {/* --------------------------------------------------------- exercises */}

      <ExerciseDetailSheet
        visible={exerciseOpen && !exerciseFormOpen && !sessionOpen}
        exercise={readExercise ?? null}
        groupName={
          groups.find((group) => group.id === readExercise?.muscleGroupId)?.name ?? 'Gym'
        }
        measurementName={
          measurementOptions.find(
            (option) => option.id === readExercise?.measurementKind,
          )?.name ?? 'kg'
        }
        basis={measurementBasis(measurementOptions, readExercise?.measurementKind ?? '')}
        media={readMedia}
        history={readHistory}
        restSeconds={restSeconds}
        onClose={() => shut(setExerciseSheet)}
        onEdit={() => readExerciseId && openExerciseForm(readExerciseId)}
        onAddMedia={(kind, uri) => readExerciseId && addExerciseMedia(readExerciseId, kind, uri)}
        onRemoveMedia={(mediaId) => readExerciseId && removeExerciseMedia(readExerciseId, mediaId)}
        onOpenSession={setSessionDate}
      />

      <ExerciseFormSheet
        key={`exercise-form-${exerciseForm.opens}`}
        visible={exerciseFormOpen}
        exercise={formExercise ?? null}
        groups={groups}
        onAddGroup={addGroup}
        measurementOptions={measurementOptions}
        onAddMeasurement={addMeasurement}
        initialGroupId={groupSheet.subject ?? undefined}
        media={formMedia}
        onAddMedia={(kind, uri) => formSubjectId && addExerciseMedia(formSubjectId, kind, uri)}
        onRemoveMedia={(mediaId) => formSubjectId && removeExerciseMedia(formSubjectId, mediaId)}
        onClose={() => shut(setExerciseForm)}
        onSave={(values) => {
          if (formSubjectId) updateExercise(formSubjectId, values);
          else addExercise(values);
          shut(setExerciseForm);
        }}
      />

      <SessionDetailSheet
        visible={sessionOpen}
        exerciseName={readExercise?.name ?? 'Exercise'}
        entry={openSession}
        restSeconds={restSeconds}
        onClose={() => setSessionDate(null)}
      />

      <UndoBar
        message={undo?.message ?? null}
        onUndo={() => { undo?.restore(); setUndo(null); }}
        onDismiss={() => setUndo(null)}
      />
    </>
  );
}

/* -------------------------------------------------------------------- rows */

/** A link, not a button. It goes somewhere; it does not do anything. */
function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      style={styles.seeAll}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.seeAllLabel}>{label}</Text>
      <CaretRightIcon size={13} color={colors.accent} />
    </Pressable>
  );
}

/**
 * A muscle group in the preview, as a row rather than a grid cell.
 *
 * The grid belongs in the sheet, where reordering happens and there is room
 * for it. Here the section sits under a list of template cards, and three grid
 * tiles in the middle of that column would break the rhythm of the page for no
 * gain — the preview exists to name the section, not to be browsed.
 */
function GroupRow({
  name, count, colour, onPress,
}: {
  name: string;
  count: number;
  colour: string;
  onPress: () => void;
}) {
  return (
    <Card>
      <Pressable
        style={styles.groupRow}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${count} exercises`}
      >
        <View style={[styles.groupTile, { backgroundColor: colour + '22' }]}>
          <Text style={[styles.groupInitial, { color: colour }]}>
            {name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.groupText}>
          <Text style={styles.groupName} numberOfLines={1}>{name}</Text>
          <Text style={styles.groupCount}>
            {count} exercise{count === 1 ? '' : 's'}
          </Text>
        </View>
        <CaretRightIcon size={14} color={colors.textFaint} />
      </Pressable>
    </Card>
  );
}

/** One side of the rest stepper. Square, accent-tinted, 46pt. */
function Stepper({
  icon, onPress, disabled, label,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  disabled: boolean;
  label: string;
}) {
  return (
    <Pressable
      style={[styles.stepper, disabled && styles.stepperDisabled]}
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  /* --- rest timer --- */
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  stepper: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  stepperDisabled: { opacity: 0.35 },
  restBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  restInput: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.text,
    // Without this the value visibly jitters as the stepper changes its width.
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  restUnit: { ...typography.caption, fontSize: 10, color: colors.textFaint },
  restHint: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textFaint,
    lineHeight: 15,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },

  /* --- group preview row --- */
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  groupTile: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupInitial: { fontSize: 17, fontWeight: '700', letterSpacing: -0.5 },
  groupText: { flex: 1, gap: 1 },
  groupName: { ...typography.row, fontWeight: '500', color: colors.text },
  groupCount: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },

  /* --- shared --- */
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
  },
  seeAllLabel: { ...typography.label, fontWeight: '600', color: colors.accent },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
