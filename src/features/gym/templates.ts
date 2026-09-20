import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/gym';
import type { WorkoutTemplate } from '@/types';

/** The days you have written down and can repeat. */

export function useWorkoutTemplates(): WorkoutTemplate[] {
  const rows = useRows(repo.templatesQuery());
  const links = useRows(repo.templateExercisesQuery());
  return useMemo(() => repo.assembleTemplates(rows, links), [rows, links]);
}


export function useUpdateTemplate() {
  return guard(repo.updateTemplate);
}

export function useTemplateActions() {
  return useMemo(
    () => ({
      addTemplate: repo.addTemplate,
      renameTemplate: guard(repo.renameTemplate),
      updateTemplate: guard(repo.updateTemplate),
      deleteTemplate: guard(repo.deleteTemplate),
      restoreTemplate: guard(repo.restoreTemplate),
      addExerciseToTemplate: guard(repo.addExerciseToTemplate),
      removeExerciseFromTemplate: guard(repo.removeExerciseFromTemplate),
    }),
    [],
  );
}
