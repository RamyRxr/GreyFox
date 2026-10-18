import { useState } from 'react';

import { BrowseSheet } from '../layout/browse-sheet';
import { Button } from '../ui/button';
import { FilterSelect, type FilterOption } from '../ui/filter-select';
import { useUndo } from '../ui/undo-bar';
import { ExerciseCard } from './exercise-card';
import { ExerciseDetailHost } from './exercise-detail-host';
import { ExerciseFormHost } from './exercise-form-host';
import { TemplateCard } from './template-card';
import { TemplateDetailSheet } from './template-detail-sheet';
import { TemplateFormSheet } from './template-form-sheet';
import { useTemplateDeletes } from './use-template-deletes';
import {
  useBestSets, useExercises, useExerciseThumbnails, useGymActions, useLastPerformedAll,
  useMuscleGroups, useTemplateActions, useTemplateHistory, useWorkout, useWorkoutTemplates,
} from '@/features/gym';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings } from '@/features/settings';
import {
  ALL_GROUPS, effectiveGroup, filterByGroup, groupsWithExercises, plural, templateSearchText,
} from '@/lib';

import { BarbellIcon, CheckCircleIcon, PlusCircleIcon } from 'phosphor-react-native';
import { colors, makeStyles } from '@/theme';

/**
 * Which way into the session is open, or null for none.
 *
 * **One value, where the screen used to keep three booleans.** `starting`,
 * `picking` and `addingTemplate` were separate pieces of state that could
 * each be true — and must never be, because only one window can be up at a
 * time. Nothing enforced that; it held because every setter happened to
 * clear the others. A union cannot get into the state the booleans could.
 *
 * `template` starts a session from one and `addTemplate` merges one into a
 * session already going — the same list, two different verbs. See
 * `applyTemplate` in the workout store for why those are not the same act.
 */
export type BuilderSurface =
  | 'template'
  | 'addTemplate'
  | 'newTemplate'
  | 'exercises'
  | 'newExercise'
  | null;

interface Props {
  surface: BuilderSurface;
  onChangeSurface: (next: BuilderSurface) => void;
}

/**
 * Every way of putting exercises into today, in one place.
 *
 * These four surfaces were ~170 lines of JSX held in a `builderSheets`
 * variable inside the workout screen, which also held the empty-state screen
 * and the running-session screen — three unrelated things in one 917-line
 * component, and the reason it took twenty commits in a year.
 *
 * **A host, like `ExerciseDetailHost` and `TemplateBrowseHost`.** Everything
 * here is derivable from `features/gym` and the pins, so the screen hands
 * over which surface is open and nothing else. That is also what lets the
 * empty screen and the running screen share it without either one owning it.
 */
export function WorkoutBuilderHost({ surface, onChangeSurface }: Props) {
  const styles = useStyles();

  const workout = useWorkout();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const groups = useMuscleGroups();
  const settings = useSettings();
  const bestSets = useBestSets();
  const lastPerformed = useLastPerformedAll();
  const thumbnails = useExerciseThumbnails();
  const togglePin = useTogglePin();
  const pinnedTemplateIds = usePinnedIds('template');
  const pinnedExerciseIds = usePinnedIds('exercise');
  const orderedTemplates = usePinFirst('template', templates);
  const orderedExercises = usePinFirst('exercise', exercises);
  const { saveTemplate } = useTemplateActions();
  const undo = useUndo();
  const {
    startWorkoutFromTemplate, applyTemplateToWorkout, addExerciseToWorkout,
  } = useGymActions();

  /** Held until confirmed, so a six-exercise session is one trip, not six. */
  const [selected, setSelected] = useState<string[]>([]);
  /**
   * The muscle group the picker is narrowed to, or `ALL_GROUPS`.
   *
   * Kept apart from `selected`, so narrowing to Back after ticking two chest
   * exercises keeps both ticks — the filter changes what you are looking at,
   * not what you have chosen.
   */
  const [groupFilter, setGroupFilter] = useState<string>(ALL_GROUPS);
  /**
   * The exercise being read from inside the picker, if any.
   *
   * Picking something you have not done in a month is a decision you cannot
   * make from a name, and leaving the picker to look it up loses the
   * selection built so far. It opens over the top instead.
   */
  const [reading, setReading] = useState<string | null>(null);

  /**
   * Where closing a nested form goes back to.
   *
   * The X on a form means "close this", and what is underneath decides what
   * that leaves you looking at. Reached from the template list, closing the
   * new-template form should put the list back — it dropped you all the way
   * out to the workout page instead, which is dismissing three surfaces to
   * cancel one. Reached from the empty screen there is no list behind it,
   * so there is genuinely nothing to return to; the same variable answers
   * both, and the new-exercise form uses it for the same reason.
   */
  const [returnTo, setReturnTo] = useState<BuilderSurface>(null);

  const openNested = (next: BuilderSurface) => {
    setReturnTo(surface);
    onChangeSurface(next);
  };

  const closeNested = () => {
    onChangeSurface(returnTo);
    setReturnTo(null);
  };
  /**
   * The exercise being edited from inside the picker.
   *
   * The pencil on the detail sheet used to close the sheet and do nothing
   * else, on the reasoning that a picker is for choosing and the library is
   * managed in Settings. That is a defensible rule and it still left a
   * button on screen that did not work — and finding a typo in an exercise
   * name is something that happens exactly while reading it. `opens` keys
   * the form so each edit starts from the exercise it was opened for.
   */
  const [editing, setEditing] = useState<{ id: string | null; opens: number }>({
    id: null, opens: 0,
  });

  /**
   * The template being read, and the one being rewritten.
   *
   * Pressing a template card starts the day, which is the right thing for it
   * to do and leaves no gesture for "what is actually in this one" —
   * choosing between four push days by name alone is guesswork. The eye
   * answers that and the pencil changes it, both without losing the list.
   */
  const [inspecting, setInspecting] = useState<string | null>(null);
  const [templateForm, setTemplateForm] = useState<{ id: string | null; opens: number }>({
    id: null, opens: 0,
  });

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const deletes = useTemplateDeletes(undo, byId);

  const close = () => { onChangeSurface(null); setSelected([]); };

  /*
    The filter goes back to all when the picker *opens*, not when it closes.
    Reset on close, the list jumped from the filtered rows to all 643 while
    the window was still fading out. Opening means arriving from nothing —
    coming back from the new-exercise form is returning, and keeps it.
    Done during render rather than in an effect, so the first frame is
    already right; see the same pattern in `ExercisePicker`.
  */
  const [lastSurface, setLastSurface] = useState<BuilderSurface>(surface);
  if (surface !== lastSurface) {
    setLastSurface(surface);
    if (surface === 'exercises' && lastSurface === null) setGroupFilter(ALL_GROUPS);
  }

  /*
    What the picker offers: the library, less what today already holds, then
    narrowed to the chosen group. Only groups with something left in them are
    options, and a choice that ran dry reads as all — see `lib/exercise-filter`.
  */
  const pickable = orderedExercises.filter(
    (exercise) => !workout.entries.some((entry) => entry.exerciseId === exercise.id),
  );
  const offeredGroups = groupsWithExercises(groups, pickable);
  const activeGroup = effectiveGroup(groupFilter, offeredGroups);
  const activeGroupName = offeredGroups.find((group) => group.id === activeGroup)?.name;
  const shownExercises = filterByGroup(pickable, activeGroup);
  const groupOptions: FilterOption[] = [
    { key: ALL_GROUPS, label: 'All', title: 'All groups' },
    ...offeredGroups.map((group) => ({ key: group.id, label: group.name })),
  ];

  /* The same list, asked twice: once to begin a day and once to widen one. */
  const choosingTemplate = surface === 'template' || surface === 'addTemplate';
  const adding = surface === 'addTemplate';

  const open = templates.find((template) => template.id === inspecting) ?? null;
  const editingTemplate = templates.find((t) => t.id === templateForm.id) ?? null;
  const templateFormOpen = surface === 'newTemplate' || templateForm.id !== null;
  const history = useTemplateHistory(open?.name);

  return (
    <>
      <BrowseSheet
        /*
          A window either way now.

          Starting a day used to push a whole screen called "Start from a
          template", which covered the thing you were building and looked
          like a different mechanism from the exercise picker beside it —
          same job, same list, two shapes.
        */
        window
        size="tall"
        visible={choosingTemplate && inspecting === null && !templateFormOpen}
        title={adding ? 'Add a template' : 'Start from a template'}
        onClose={close}
        items={orderedTemplates}
        keyOf={(template) => template.id}
        nameText={(template) => template.name}
        searchText={(template) => templateSearchText(template, byId)}
        placeholder="Search templates"
        emptyHint={
          templates.length === 0
            ? 'No templates yet. Write one with the button beside the search and it becomes a day you can start in one tap.'
            : 'No templates match that.'
        }
        onNew={() => openNested('newTemplate')}
        newLabel="New template"
        overlay={undo.bar}
        renderItem={(template) => (
          <TemplateCard
            template={template}
            exercisesById={byId}
            defaultRestSeconds={settings.restTimerSeconds}
            pinned={pinnedTemplateIds.includes(template.id)}
            // The card itself is the verb this surface exists for.
            onOpen={() => {
              if (adding) applyTemplateToWorkout(template.id);
              else startWorkoutFromTemplate(template.id);
              close();
            }}
            onTogglePin={() => togglePin('template', template.id)}
            onInspect={() => setInspecting(template.id)}
            onEdit={() =>
              setTemplateForm((c) => ({ id: template.id, opens: c.opens + 1 }))}
          />
        )}
      />

      {/* What is in it, without committing to running it. */}
      <TemplateDetailSheet
        visible={inspecting !== null && !templateFormOpen}
        template={open}
        exercisesById={byId}
        defaultRestSeconds={settings.restTimerSeconds}
        history={history}
        pinnedExerciseIds={pinnedExerciseIds}
        lastPerformed={lastPerformed}
        bestSets={bestSets}
        thumbnails={thumbnails}
        onClose={() => setInspecting(null)}
        onEditDetails={() => {
          if (open) setTemplateForm((c) => ({ id: open.id, opens: c.opens + 1 }));
        }}
        onOpenExercise={setReading}
        onEditExercise={(id) => setEditing((c) => ({ id, opens: c.opens + 1 }))}
        onTogglePinExercise={(id) => togglePin('exercise', id)}
        onRemoveExercise={(id) => {
          if (open) deletes.removeExercise(open, id);
        }}
        onAddExercises={() => {
          if (open) setTemplateForm((c) => ({ id: open.id, opens: c.opens + 1 }));
        }}
        overlay={undo.bar}
      />

      {/*
        One form, two jobs. Creating starts the day it just described,
        because a template written here was written to be used today;
        editing only saves, because you were in the middle of choosing one.
      */}
      <TemplateFormSheet
        key={`workout-template-form-${templateForm.opens}-${surface === 'newTemplate'}`}
        visible={templateFormOpen}
        template={editingTemplate}
        defaultRestSeconds={settings.restTimerSeconds}
        exercises={orderedExercises}
        groups={groups}
        initialExerciseIds={editingTemplate?.exerciseIds ?? []}
        onNewExercise={() => openNested('newExercise')}
        onClose={() => {
          setTemplateForm((c) => ({ ...c, id: null }));
          if (surface === 'newTemplate') closeNested();
        }}
        onSave={(values) => {
          if (editingTemplate) {
            saveTemplate(editingTemplate.id, values);
            setTemplateForm((c) => ({ ...c, id: null }));
            return;
          }

          // A failed save has already said so; there is no template to start.
          const id = saveTemplate(null, values);
          if (id === undefined) return;
          startWorkoutFromTemplate(id);
          close();
        }}
      />

      {/*
        A window, not a page.

        Picking exercises is a step inside starting a session, not somewhere
        you go — and as a full-screen push it covered the workout it was
        adding to. Tall, and drawn a screen at a time: the library is hundreds
        of exercises, and the ticks and pins the rows read are named in
        `extraData` so a tapped row redraws.
      */}
      <BrowseSheet
        window
        size="tall"
        virtualized
        // `thumbnails` too: the photos arrive a moment after the first draw,
        // and a row that is not told so keeps its placeholder.
        extraData={[selected, pinnedExerciseIds, lastPerformed, bestSets, thumbnails]}
        visible={surface === 'exercises' && reading === null}
        title="Pick exercises"
        subtitle={
          activeGroupName === undefined
            ? `${shownExercises.length} ${plural(shownExercises.length, 'exercise')}`
            : `${shownExercises.length} in ${activeGroupName}`
        }
        onClose={close}
        items={shownExercises}
        resetKey={activeGroup}
        filter={
          // A filter with one group to choose is a filter with nothing to do.
          offeredGroups.length > 1 ? (
            <FilterSelect
              options={groupOptions}
              value={activeGroup}
              onChange={setGroupFilter}
              accessibilityLabel="Filter by muscle group"
            />
          ) : undefined
        }
        keyOf={(exercise) => exercise.id}
        nameText={(exercise) => exercise.name}
        searchText={(exercise) =>
          `${exercise.name} ${exercise.equipment ?? ''} ${
            groups.find((group) => group.id === exercise.muscleGroupId)?.name ?? ''
          }`
        }
        placeholder="Search exercises"
        emptyHint={
          activeGroupName === undefined
            ? 'Nothing matches. Add one with the button beside the search.'
            : `Nothing in ${activeGroupName} matches. Try all groups, or add one with the button beside the search.`
        }
        emptyIcon={<BarbellIcon size={24} color={colors.textFaint} />}
        onNew={() => openNested('newExercise')}
        newLabel="New exercise"
        renderItem={(exercise) => (
          <ExerciseCard
            exercise={exercise}
            pinned={pinnedExerciseIds.includes(exercise.id)}
            last={lastPerformed[exercise.id]}
            best={bestSets[exercise.id]}
            thumbUri={thumbnails[exercise.id]}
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
            deleteIcon={<SelectMark on={selected.includes(exercise.id)} />}
          />
        )}
        footer={
          <>
            <Button
              variant="secondary"
              label="Cancel"
              onPress={close}
              style={styles.footerAction}
            />
            <Button
              label={selected.length === 0 ? 'Done' : `Done · ${selected.length}`}
              onPress={() => {
                if (selected.length === 0) return;
                selected.forEach(addExerciseToWorkout);
                close();
              }}
              style={[styles.footerAction, selected.length === 0 && styles.footerOff]}
            />
          </>
        }
      />

      {/*
        Read an exercise without losing the selection behind it, and correct
        it without leaving either.
      */}
      <ExerciseDetailHost
        visible={reading !== null && editing.id === null}
        exerciseId={reading}
        onClose={() => setReading(null)}
        onEdit={() =>
          setEditing((current) => ({ id: reading, opens: current.opens + 1 }))}
      />

      <ExerciseFormHost
        key={`picker-exercise-edit-${editing.opens}`}
        visible={editing.id !== null}
        exerciseId={editing.id}
        onClose={() => setEditing((current) => ({ ...current, id: null }))}
      />

      {/*
        Reachable from inside the picker, because the moment you discover an
        exercise is missing is while looking for it.
      */}
      <ExerciseFormHost
        key={`workout-exercise-form-${surface === 'newExercise' ? 'open' : 'shut'}`}
        visible={surface === 'newExercise'}
        exerciseId={null}
        // Filed under the group the picker is narrowed to, as a start.
        initialGroupId={
          returnTo === 'exercises' && activeGroup !== ALL_GROUPS ? activeGroup : undefined
        }
        onClose={closeNested}
        onCreated={(id) => {
          // Pre-selected, because creating it here means you want it today.
          setSelected((current) => [...current, id]);
          // And shown: filed under another group, a narrowed list would hide
          // it, leaving "Done · 1" counting a tick nobody can see.
          setGroupFilter(ALL_GROUPS);
        }}
      />
    </>
  );
}

/** Whether this exercise is going into today. The picker's only state. */
function SelectMark({ on }: { on: boolean }) {
  return on
    ? <CheckCircleIcon size={19} color={colors.accent} weight="fill" />
    : <PlusCircleIcon size={19} color={colors.textMuted} />;
}

const useStyles = makeStyles((t) => ({
  footerAction: { flex: 1 },
  footerOff: { opacity: 0.4 },
}));
