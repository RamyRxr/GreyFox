import { useState } from 'react';

import { BrowseSheet } from '../layout/browse-sheet';
import { Button } from '../ui/button';
import { ExerciseCard } from './exercise-card';
import { ExerciseDetailHost } from './exercise-detail-host';
import { ExerciseFormHost } from './exercise-form-host';
import { ExerciseFormSheet } from './exercise-form-sheet';
import { TemplateCard } from './template-card';
import { TemplateFormSheet } from './template-form-sheet';
import {
  useAddMeasurementOption, useAddMuscleGroup, useBestWeights, useExercises,
  useGymActions, useLastPerformedAll, useMeasurementOptions, useMediaActions,
  useMuscleGroups, useTemplateActions, useWorkout, useWorkoutTemplates,
} from '@/features/gym';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings } from '@/features/settings';
import { StyleSheet } from 'react-native';
import { BarbellIcon, CheckCircleIcon, PlusCircleIcon } from 'phosphor-react-native';
import { colors } from '@/theme';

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
  const workout = useWorkout();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const groups = useMuscleGroups();
  const settings = useSettings();
  const measurements = useMeasurementOptions();
  const bestWeights = useBestWeights();
  const lastPerformed = useLastPerformedAll();
  const addMeasurement = useAddMeasurementOption();
  const addGroup = useAddMuscleGroup();
  const togglePin = useTogglePin();
  const pinnedTemplateIds = usePinnedIds('template');
  const pinnedExerciseIds = usePinnedIds('exercise');
  const orderedTemplates = usePinFirst('template', templates);
  const orderedExercises = usePinFirst('exercise', exercises);
  const { addTemplate, addExerciseToTemplate } = useTemplateActions();
  const { addExerciseMedia } = useMediaActions();
  const {
    addExercise, startWorkoutFromTemplate, applyTemplateToWorkout,
    addExerciseToWorkout,
  } = useGymActions();

  /** Held until confirmed, so a six-exercise session is one trip, not six. */
  const [selected, setSelected] = useState<string[]>([]);
  /**
   * The exercise being read from inside the picker, if any.
   *
   * Picking something you have not done in a month is a decision you cannot
   * make from a name, and leaving the picker to look it up loses the
   * selection built so far. It opens over the top instead.
   */
  const [reading, setReading] = useState<string | null>(null);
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

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  const close = () => { onChangeSurface(null); setSelected([]); };

  /* The same list, asked twice: once to begin a day and once to widen one. */
  const choosingTemplate = surface === 'template' || surface === 'addTemplate';
  const adding = surface === 'addTemplate';

  return (
    <>
      <BrowseSheet
        /*
          Presentation differs because the two arrivals do. Starting a day
          replaces the screen you are on, so it pushes; adding to one you are
          already running must not cover it, so it is a window.
        */
        window={adding}
        size="tall"
        visible={choosingTemplate}
        title={adding ? 'Add a template' : 'Start from a template'}
        onClose={close}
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
            // Tapping the card starts the day. No edit or delete here:
            // choosing is the only job this surface has.
            onOpen={() => {
              if (adding) applyTemplateToWorkout(template.id);
              else startWorkoutFromTemplate(template.id);
              close();
            }}
            onTogglePin={() => togglePin('template', template.id)}
          />
        )}
      />

      <TemplateFormSheet
        key={`workout-template-form-${surface === 'newTemplate' ? 'open' : 'shut'}`}
        visible={surface === 'newTemplate'}
        template={null}
        defaultRestSeconds={settings.restTimerSeconds}
        exercises={orderedExercises}
        groups={groups}
        onNewExercise={() => onChangeSurface('newExercise')}
        onClose={close}
        onSave={({ exerciseIds, ...fields }) => {
          const id = addTemplate(fields);
          exerciseIds.forEach((exerciseId) => addExerciseToTemplate(id, exerciseId));
          /*
            Straight into the session it just described. The form asks what
            goes in the day now, so there is nothing left to collect — and a
            template made here was made to be used today.
          */
          startWorkoutFromTemplate(id);
          close();
        }}
      />

      {/*
        A window, not a page.

        Picking exercises is a step inside starting a session, not somewhere
        you go — and as a full-screen push it covered the workout it was
        adding to. It takes the height of what is in it: an empty library is a
        small window, and a long list fills the screen.
      */}
      <BrowseSheet
        window
        visible={surface === 'exercises' && reading === null}
        title="Pick exercises"
        onClose={close}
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
        onNew={() => onChangeSurface('newExercise')}
        newLabel="New exercise"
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
      <ExerciseFormSheet
        key={`workout-exercise-form-${surface === 'newExercise' ? 'open' : 'shut'}`}
        visible={surface === 'newExercise'}
        exercise={null}
        groups={groups}
        onAddGroup={addGroup}
        measurementOptions={measurements}
        onAddMeasurement={addMeasurement}
        media={[]}
        onAddMedia={() => {}}
        onRemoveMedia={() => {}}
        onClose={() => onChangeSurface('exercises')}
        onSave={(values, staged) => {
          const id = addExercise(values);
          // Media picked before the exercise existed lands here — see the note
          // in `ExerciseFormSheet`.
          staged?.forEach((item) => addExerciseMedia(id, item.kind, item.uri));
          // Pre-selected, because creating it here means you want it today.
          setSelected((current) => [...current, id]);
          onChangeSurface('exercises');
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

const styles = StyleSheet.create({
  footerAction: { flex: 1 },
  footerOff: { opacity: 0.4 },
});
