import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ClipboardTextIcon,
  SquaresFourIcon, TimerIcon, TrashIcon,
} from 'phosphor-react-native';

import {
  AddButton, BrowseSheet, Card, CentreNotice, EmptyState, ExerciseCard,
  ExerciseDetailSheet, ExerciseFormSheet, ExercisePicker, MuscleGroupGrid, NameDialog,
  Screen, ScreenHeader, SectionDivider, SessionDetailSheet, Stepper, TemplateCard,
  TemplateDetailSheet, TemplateFormSheet, UndoBar,
} from '@/components';
import {
  measurementBasis, useAddMeasurementOption, useAddMuscleGroup, useBestSets, useExerciseThumbnails,
  useExercise, useExerciseHistory, useExerciseMedia, useExercises,
  useExercisesByGroup, useExerciseCounts, useGymActions, useLastPerformedAll,
  useMeasurementOptions, useMediaActions, useMoveMuscleGroup, useMuscleGroups,
  useTemplateActions, useTemplateHistory, useWorkoutTemplates, useDeleteMuscleGroup,
} from '@/features/gym';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { formatRestTight } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise, WorkoutTemplate } from '@/types';

/**
 * How many templates are shown before "See all".
 *
 * Only templates preview now. Muscle groups used to as well, and it was the
 * wrong shape for them: a preview plus a link suits a list that grows without
 * limit, and there are seven groups whose whole point is the order they are
 * in. Hiding four of them behind a tap put the one thing you came to do on a
 * second screen. They all show, as a grid — see `MuscleGroupGrid`.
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
  const styles = useStyles();

  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const bestSets = useBestSets();
  const thumbnails = useExerciseThumbnails();
  const lastPerformed = useLastPerformedAll();
  const moveGroup = useMoveMuscleGroup();
  const measurementOptions = useMeasurementOptions();
  const addGroup = useAddMuscleGroup();
  const deleteMuscleGroup = useDeleteMuscleGroup();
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
  /*
    Which group's delete is waiting to be confirmed, by id.

    A separate piece of state from the window itself so the question survives
    the window closing underneath it — deleting the group closes the list it
    was asked from, and a confirmation that unmounts with its own subject
    cannot report what it did.
  */
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<string | null>(null);
  /* The "Add group" cell at the end of the grid, asking for a name. */
  const [addingGroup, setAddingGroup] = useState(false);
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
  /*
    Named from the id being confirmed, not from `openGroup`.

    The question outlives the window — confirming closes the list — so
    reading the name off the open sheet would blank the message mid-sentence
    as it animates away.
  */
  const confirmGroupName = groups.find((group) => group.id === confirmDeleteGroup)?.name
    ?? 'this group';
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

  const deleteExercise = (exercise: Exercise) => {
    // Snapshot the templates holding it *before* archiving, which strips it
    // out of all of them. Without this the undo brings back an exercise that
    // has quietly fallen out of every day it belonged to.
    // The repository reports which templates it pulled the exercise out of, so
    // the undo puts it back in exactly those and not in every template.
    const templateIds = archiveExercise(exercise.id);
    setUndo({
      message: `${exercise.name} removed`,
      restore: () => restoreExercise(exercise.id, templateIds),
    });
  };

  const removeTemplate = (template: WorkoutTemplate) => {
    deleteTemplate(template.id);
    setUndo({
      message: `${template.name} deleted`,
      restore: () => restoreTemplate(template.id),
    });
  };

  const saveTemplate = (values: {
    name: string;
    description: string;
    restSeconds: number | null;
    plannedMinutes: number | null;
    exerciseIds: string[];
  }) => {
    const { exerciseIds, ...fields } = values;
    const target = templateForm.subject;
    if (target && target !== 'new') {
      updateTemplate(target.id, fields);
    } else {
      /*
        The exercises chosen on the form go in once the template has an id,
        which is the same shape as media on a new exercise and for the same
        reason — a link needs both ends to exist.
      */
      const id = addTemplate(fields);
      exerciseIds.forEach((exerciseId) => addExerciseToTemplate(id, exerciseId));
    }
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
      best={bestSets[exercise.id]}
      thumbUri={thumbnails[exercise.id]}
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
          divider
          inline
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

        {/*
          One row: the question on the left, the answer and its two buttons on
          the right.

          It was a card label, a centred stepper on its own line, and three
          lines of explanation — a section's worth of chrome around a single
          number you change about twice. Everything that block said is either
          obvious from watching it once (it counts down after a set) or
          belongs where it applies (a template keeps its own rest, which the
          template form says at the point you set it).
        */}
        <Card>
          <View style={styles.rest}>
            <Text style={styles.restLabel}>Rest time between sets :</Text>
            <Stepper
              value={restSeconds}
              display={formatRestTight(restSeconds)}
              min={REST_MIN_SECONDS}
              max={REST_MAX_SECONDS}
              step={REST_STEP_SECONDS}
              onChange={(next) => updateSettings({ restTimerSeconds: next })}
              label="rest"
            />
          </View>
        </Card>

        {/* ----------------------------------------------- groups & exercises */}

        <SectionDivider
          label="Muscle groups"
          icon={<SquaresFourIcon size={13} color={colors.textSecondary} />}
          value={String(groups.length)}
          caption="Tap one to see its exercises. The arrows set the order the Gym tab shows them in."
        />

        <MuscleGroupGrid
          groups={groups}
          counts={counts}
          onSelect={openGroupSheet}
          onMove={moveGroup}
          onAdd={() => setAddingGroup(true)}
        />

        <Text style={styles.note}>
          These groups are a starting point, not a fixed list. Deleting one
          takes its exercises out of the library with it; the sets you have
          already logged against them stay in your history.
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

      {/*
        A window over the settings page, not a screen instead of it.

        Opening a group is a step inside managing the library — you tapped a
        tile to see what is filed under it and you want to be back on the grid
        a moment later. As a full-screen push it replaced the page it came
        from, so closing it felt like navigating rather than like putting
        something down.

        `tall` rather than `fit`, because this one is a list you search: a
        window that resizes itself to however many exercises happen to match
        what you have typed would move under your thumb as you type.
      */}
      <BrowseSheet
        window
        size="tall"
        visible={exercisesOpen && !overExercise}
        title={openGroup?.name ?? 'Exercises'}
        subtitle={`${groupExercises.length} exercise${groupExercises.length === 1 ? '' : 's'}`}
        onClose={() => setGroupSheet((current) => ({ ...current, open: false }))}
        items={orderedGroupExercises}
        keyOf={(exercise) => exercise.id}
        nameText={(exercise) => exercise.name}
        searchText={(exercise) => `${exercise.name} ${exercise.equipment ?? ''}`}
        renderItem={(exercise) => renderExercise(exercise)}
        placeholder="Search exercises"
        emptyHint="No exercise in this group matches that."
        emptyIcon={<BarbellIcon size={24} color={colors.textFaint} />}
        /*
          Beside the search, not under the list.

          The moment you find out the exercise you want is missing is while
          you are searching for it and not finding it — so the way to add one
          belongs level with the field you are typing in, which is where
          `onNew` puts it. Under the list it was a full-width button you had
          to scroll past every result to reach.
        */
        onNew={() => openExerciseForm('new')}
        newLabel="Add an exercise to this group"
        headActions={
          <Pressable
            style={styles.headAction}
            onPress={() => setConfirmDeleteGroup(groupSheet.subject)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${openGroup?.name ?? 'this group'}`}
          >
            <TrashIcon size={16} color={colors.warm} />
          </Pressable>
        }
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
        bestSets={bestSets}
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
        exercises={exercises}
        groups={groups}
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
        onRemoveMedia={removeExerciseMedia}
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
        onRemoveMedia={removeExerciseMedia}
        onClose={() => shut(setExerciseForm)}
        onSave={(values, staged) => {
          if (formSubjectId) {
            updateExercise(formSubjectId, values);
          } else {
            // Media picked before the exercise existed lands here — see the
            // note in `ExerciseFormSheet`.
            const id = addExercise(values);
            staged?.forEach((item) => addExerciseMedia(id, item.kind, item.uri));
          }
          shut(setExerciseForm);
        }}
      />

      <SessionDetailSheet
        visible={sessionOpen}
        exerciseName={readExercise?.name ?? 'Exercise'}
        entry={openSession}
        basis={measurementBasis(measurementOptions, readExercise?.measurementKind ?? '')}
        restSeconds={restSeconds}
        onClose={() => setSessionDate(null)}
      />

      {/*
        The one destructive step in the app with no undo behind it.

        Archiving an exercise is reversible from the bar below, so it just
        happens. This is not: it removes a group *and* takes every exercise
        filed under it out of the library and out of every template, which is
        too much to do on a mis-tap. So it asks first, in the app's own
        notice rather than a platform alert — the same gold box that tells you
        a meal is already saved, because this is the app talking about its own
        data rather than the operating system interrupting.
      */}
      <NameDialog
        visible={addingGroup}
        title="New muscle group"
        label="Name"
        placeholder="Calves"
        onCancel={() => setAddingGroup(false)}
        onSubmit={(name) => { addGroup(name); setAddingGroup(false); }}
      />

      <CentreNotice
        visible={confirmDeleteGroup !== null}
        title="Delete this group?"
        message={
          `If you delete ${confirmGroupName}, every exercise in it goes too — `
          + 'they leave the library and every template. Sets you have already '
          + 'logged against them stay in your history.'
        }
        action="Keep it"
        confirmLabel="Delete group"
        onConfirm={() => {
          if (confirmDeleteGroup) deleteMuscleGroup(confirmDeleteGroup);
          setConfirmDeleteGroup(null);
          setGroupSheet((current) => ({ ...current, open: false }));
        }}
        onDismiss={() => setConfirmDeleteGroup(null)}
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
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  /* --- rest timer --- */
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.lg,
  },
  /* Takes the room left over, so the stepper sits hard against the right. */
  restLabel: { flex: 1, ...typography.row, color: t.colors.text },
  headAction: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.warm + '44',
  },

  /* --- group preview row --- */

  /* --- shared --- */
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: t.spacing.sm,
  },
  seeAllLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
