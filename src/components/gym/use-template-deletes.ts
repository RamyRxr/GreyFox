import { useTemplateActions } from '@/features/gym';
import { useStrings } from '@/i18n';
import type { Exercise, WorkoutTemplate } from '@/types';
import type { Undo } from '../ui/undo-bar';

type Named = Pick<WorkoutTemplate, 'id' | 'name'>;

/**
 * Deleting a template, and taking an exercise out of one — each done on the
 * tap and offered back through `undo` for five seconds.
 *
 * **Every surface that deletes from a template calls this**: Gym settings, the
 * Gym tab's template window and the workout builder. Each used to delete on
 * its own, and only Gym settings offered the way back — so the same trash can
 * was undoable in one place and final in another.
 *
 * An exercise put back goes to the end of the template, not to the slot it
 * left.
 */
export function useTemplateDeletes(
  undo: Undo,
  exercisesById: ReadonlyMap<string, Pick<Exercise, 'name'>>,
) {
  const {
    deleteTemplate, restoreTemplate, removeExerciseFromTemplate, addExerciseToTemplate,
  } = useTemplateActions();
  const words = useStrings().gym.templates;

  return {
    deleteTemplate: (template: Named) => {
      deleteTemplate(template.id);
      undo.offer(words.deleted(template.name), () => restoreTemplate(template.id));
    },
    removeExercise: (template: Named, exerciseId: string) => {
      removeExerciseFromTemplate(template.id, exerciseId);
      undo.offer(
        words.removedFrom(exercisesById.get(exerciseId)?.name, template.name),
        () => addExerciseToTemplate(template.id, exerciseId),
      );
    },
  };
}
