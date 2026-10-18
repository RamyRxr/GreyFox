import { useMemo, useState } from 'react';

import { BrowseSheet } from '../layout/browse-sheet';
import { useUndo } from '../ui/undo-bar';
import { TemplateCard } from './template-card';
import { TemplateDetailSheet } from './template-detail-sheet';
import { TemplateFormSheet } from './template-form-sheet';
import { useTemplateDeletes } from './use-template-deletes';
import {
  useBestSets, useExerciseThumbnails, useLastPerformedAll, useMuscleGroups,
  useExercises, useTemplateActions, useTemplateHistory, useWorkoutTemplates,
} from '@/features/gym';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings } from '@/features/settings';
import { templateSearchText } from '@/lib';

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
  const bestSets = useBestSets();
  const lastPerformed = useLastPerformedAll();
  const thumbnails = useExerciseThumbnails();
  const togglePin = useTogglePin();
  const pinnedTemplateIds = usePinnedIds('template');
  const pinnedExerciseIds = usePinnedIds('exercise');
  const ordered = usePinFirst('template', templates);
  const { saveTemplate } = useTemplateActions();
  const undo = useUndo();

  /** Which template is being read, and which is being written. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<{ subject: string | 'new' | null; opens: number }>({
    subject: null, opens: 0,
  });

  const byId = useMemo(
    () => new Map(exercises.map((exercise) => [exercise.id, exercise])),
    [exercises],
  );
  const deletes = useTemplateDeletes(undo, byId);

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
        searchText={(template) => templateSearchText(template, byId)}
        placeholder="Search templates"
        emptyHint={
          templates.length === 0
            ? 'No templates yet. Build one with the button beside the search and it becomes a day you can start in one tap.'
            : 'Nothing matches that.'
        }
        onNew={() => setForm((current) => ({ subject: 'new', opens: current.opens + 1 }))}
        newLabel="New template"
        overlay={undo.bar}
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
            onDelete={() => deletes.deleteTemplate(template)}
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
        bestSets={bestSets}
        thumbnails={thumbnails}
        onClose={() => setOpenId(null)}
        onEditDetails={() => {
          if (open) setForm((current) => ({ subject: open.id, opens: current.opens + 1 }));
        }}
        onOpenExercise={(id) => onOpenExercise?.(id)}
        onEditExercise={(id) => onOpenExercise?.(id)}
        onTogglePinExercise={(id) => togglePin('exercise', id)}
        onRemoveExercise={(id) => {
          if (open) deletes.removeExercise(open, id);
        }}
        onAddExercises={() => {
          if (open) setForm((current) => ({ subject: open.id, opens: current.opens + 1 }));
        }}
        overlay={undo.bar}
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
        onSave={(values) => {
          saveTemplate(editing?.id ?? null, values);
          shutForm();
        }}
      />
    </>
  );
}
