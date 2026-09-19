import { useMemo, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { PlusIcon } from 'phosphor-react-native';

import { BrowseSheet } from '../layout/browse-sheet';
import { TemplateCard } from './template-card';
import { TemplateDetailSheet } from './template-detail-sheet';
import { TemplateFormSheet } from './template-form-sheet';
import {
  useBestWeights, useLastPerformedAll, useMuscleGroups,
  useExercises, useTemplateActions, useTemplateHistory, useWorkoutTemplates,
} from '@/features/gym';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings } from '@/features/settings';
import { colors, layout, radius } from '@/theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Opens one of the template's exercises. Omit where there is nowhere to go. */
  onOpenExercise?: (exerciseId: string) => void;
}

/**
 * The template library, in a window.
 *
 * The Gym tab's "Workout templates" row used to push `/settings/gym` — you
 * tapped something in Gym and landed in Settings, on a screen that also holds
 * muscle groups, rest defaults and measurement kinds. The templates were
 * there; the tab you were in was not.
 *
 * **A host, like `ExerciseDetailHost` and for the same reason.** Browsing
 * templates properly means a list, a detail sheet, an edit form and about
 * fifteen values all derivable from nothing but "which template" — so a
 * screen that wants this should not have to assemble it. Settings already
 * assembles it at length, which is exactly the work this avoids doing twice.
 *
 * Tapping a card reads; the pencil changes. That split is the one
 * `TemplateDetailSheet` exists to make, and it is kept here.
 */
export function TemplateBrowseHost({ visible, onClose, onOpenExercise }: Props) {
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const groups = useMuscleGroups();
  const settings = useSettings();
  const bestWeights = useBestWeights();
  const lastPerformed = useLastPerformedAll();
  const togglePin = useTogglePin();
  const pinnedTemplateIds = usePinnedIds('template');
  const pinnedExerciseIds = usePinnedIds('exercise');
  const ordered = usePinFirst('template', templates);
  const {
    addTemplate, updateTemplate, deleteTemplate,
    addExerciseToTemplate, removeExerciseFromTemplate,
  } = useTemplateActions();

  /** Which template is being read, and which is being written. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<{ subject: string | 'new' | null; opens: number }>({
    subject: null, opens: 0,
  });

  const byId = useMemo(
    () => new Map(exercises.map((exercise) => [exercise.id, exercise])),
    [exercises],
  );

  const open = templates.find((template) => template.id === openId) ?? null;
  const editing = form.subject === 'new'
    ? null
    : templates.find((template) => template.id === form.subject) ?? null;
  const formOpen = form.subject !== null;
  const history = useTemplateHistory(open?.name);

  const shutForm = () => setForm((current) => ({ ...current, subject: null }));

  return (
    <>
      {/* One window at a time: the list hides while a template is open over it. */}
      <BrowseSheet
        window
        size="tall"
        visible={visible && openId === null && !formOpen}
        title="Workout templates"
        onClose={onClose}
        items={ordered}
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
        emptyHint={
          templates.length === 0
            ? 'No templates yet. Build one with the button beside the search and it becomes a day you can start in one tap.'
            : 'Nothing matches that.'
        }
        action={
          <Pressable
            style={styles.add}
            onPress={() => setForm((current) => ({ subject: 'new', opens: current.opens + 1 }))}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Create a new template"
          >
            <PlusIcon size={16} color={colors.accent} weight="bold" />
          </Pressable>
        }
        renderItem={(template) => (
          <TemplateCard
            template={template}
            exercisesById={byId}
            defaultRestSeconds={settings.restTimerSeconds}
            pinned={pinnedTemplateIds.includes(template.id)}
            onOpen={() => setOpenId(template.id)}
            onTogglePin={() => togglePin('template', template.id)}
            onEdit={() =>
              setForm((current) => ({ subject: template.id, opens: current.opens + 1 }))}
            onDelete={() => deleteTemplate(template.id)}
          />
        )}
      />

      <TemplateDetailSheet
        visible={openId !== null && !formOpen}
        template={open}
        exercisesById={byId}
        defaultRestSeconds={settings.restTimerSeconds}
        history={history}
        pinnedExerciseIds={pinnedExerciseIds}
        lastPerformed={lastPerformed}
        bestWeights={bestWeights}
        onClose={() => setOpenId(null)}
        onEditDetails={() => {
          if (open) setForm((current) => ({ subject: open.id, opens: current.opens + 1 }));
        }}
        onOpenExercise={(id) => onOpenExercise?.(id)}
        onEditExercise={(id) => onOpenExercise?.(id)}
        onTogglePinExercise={(id) => togglePin('exercise', id)}
        onRemoveExercise={(id) => {
          if (open) removeExerciseFromTemplate(open.id, id);
        }}
        onAddExercises={() => {
          if (open) setForm((current) => ({ subject: open.id, opens: current.opens + 1 }));
        }}
      />

      {/*
        Keyed per open, so the form starts from the template it was opened for
        rather than from whatever was typed into it last time.
      */}
      <TemplateFormSheet
        key={`template-form-${form.opens}`}
        visible={formOpen}
        template={editing}
        defaultRestSeconds={settings.restTimerSeconds}
        exercises={exercises}
        groups={groups}
        initialExerciseIds={editing?.exerciseIds ?? []}
        onClose={shutForm}
        onSave={({ exerciseIds, ...fields }) => {
          if (editing) {
            updateTemplate(editing.id, fields);
            /*
              The form owns the whole list, so saving means making the stored
              list match it — not appending to it. Adding only the new ones
              would make removing an exercise in the form silently do nothing.
            */
            for (const id of editing.exerciseIds) {
              if (!exerciseIds.includes(id)) removeExerciseFromTemplate(editing.id, id);
            }
            for (const id of exerciseIds) {
              if (!editing.exerciseIds.includes(id)) addExerciseToTemplate(editing.id, id);
            }
          } else {
            const id = addTemplate(fields);
            exerciseIds.forEach((exerciseId) => addExerciseToTemplate(id, exerciseId));
          }
          shutForm();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  /* Square, and exactly as tall as the search field it stands beside. */
  add: {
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
});
