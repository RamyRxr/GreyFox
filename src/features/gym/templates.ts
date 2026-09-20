import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/gym';
import { useWorkoutHistory } from './history';
import type { WorkoutTemplate } from '@/types';

/** The days you have written down and can repeat. */

export function useWorkoutTemplates(): WorkoutTemplate[] {
  const rows = useRows(repo.templatesQuery());
  const links = useRows(repo.templateExercisesQuery());
  return useMemo(() => repo.assembleTemplates(rows, links), [rows, links]);
}

/**
 * What history says about one template: how often it has been run, and how
 * long it actually takes rather than how long it was planned to.
 *
 * **Matched by name, and that now survives a rename.** A session stores its
 * `template_id` and the name is resolved from it, so renaming "Push Day" keeps
 * its twelve past sessions attached. The in-memory version stored the name on
 * the session, which orphaned them and restarted the count at one.
 *
 * `avgMinutes` is null until the template has actually been done — averaging
 * an empty list gives NaN, and a stat tile reading "NaN min" is worse than one
 * reading "—".
 */
export function useTemplateHistory(templateName: string | undefined): {
  times: number;
  avgMinutes: number | null;
} {
  const history = useWorkoutHistory();
  return useMemo(() => {
    if (!templateName) return { times: 0, avgMinutes: null };
    const done = history.filter((session) => session.templateName === templateName);
    if (done.length === 0) return { times: 0, avgMinutes: null };
    const total = done.reduce((sum, session) => sum + session.minutes, 0);
    return { times: done.length, avgMinutes: Math.round(total / done.length) };
  }, [history, templateName]);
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
