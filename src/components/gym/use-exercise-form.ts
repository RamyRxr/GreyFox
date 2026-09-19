import { useState } from 'react';

import type { DraftMedia } from '@/types';
import type { ExerciseFormValues } from './exercise-form-values';

/** What the form starts from — an existing exercise, a parked draft, or nothing. */
export interface ExerciseFormInitial {
  name?: string;
  muscleGroupId?: string;
  equipment?: string;
  description?: string;
  measurementKind?: string;
  links?: string[];
  media?: DraftMedia[];
}

export interface ExerciseForm {
  name: string;
  setName: (next: string) => void;
  groupId: string;
  setGroupId: (next: string) => void;
  equipment: string;
  setEquipment: (next: string) => void;
  description: string;
  setDescription: (next: string) => void;
  measurementKind: string;
  setMeasurementKind: (next: string) => void;
  links: string[];
  setLinks: (next: string[] | ((current: string[]) => string[])) => void;
  /** The link typed but not yet added with the plus. */
  draftLink: string;
  setDraftLink: (next: string) => void;
  /** Media picked before the exercise exists. See `ExerciseFormSheet`. */
  staged: DraftMedia[];
  setStaged: (next: DraftMedia[] | ((current: DraftMedia[]) => DraftMedia[])) => void;
  /** False while the one required field is empty. */
  valid: boolean;
  /** Everything the form holds, ready to save. */
  values: () => ExerciseFormValues;
}

/**
 * The state behind the exercise form, without the form.
 *
 * Split out because edit mode needs the fields and the buttons in *different*
 * components: a detail sheet that can be edited in place owns the frame and
 * the Done control, while the panels sit in its body. Nothing can be shared
 * between two components while it lives as a dozen `useState` calls inside
 * one of them.
 *
 * **It takes initial values, and does not know where they came from.** The
 * new-exercise flow parks half-written work in `useExerciseDraft` and the
 * edit flow starts from the exercise itself; if this hook reached for the
 * draft store, opening an *existing* exercise would pick up whatever new one
 * was abandoned last. Only the caller knows which it is, so only the caller
 * decides.
 *
 * The initialisers run once per mount, which is why callers key the form to
 * remount it — typing over a field must not be undone by the row that
 * backs it arriving a render later.
 */
export function useExerciseForm(initial: ExerciseFormInitial): ExerciseForm {
  const [name, setName] = useState(initial.name ?? '');
  const [groupId, setGroupId] = useState(initial.muscleGroupId ?? '');
  const [equipment, setEquipment] = useState(initial.equipment ?? '');
  const [description, setDescription] = useState(initial.description ?? '');
  const [measurementKind, setMeasurementKind] = useState(
    initial.measurementKind ?? 'weight_reps',
  );
  const [links, setLinks] = useState<string[]>(initial.links ?? []);
  const [draftLink, setDraftLink] = useState('');
  const [staged, setStaged] = useState<DraftMedia[]>(initial.media ?? []);

  return {
    name, setName,
    groupId, setGroupId,
    equipment, setEquipment,
    description, setDescription,
    measurementKind, setMeasurementKind,
    links, setLinks,
    draftLink, setDraftLink,
    staged, setStaged,
    valid: name.trim().length > 0,
    values: () => {
      /*
        A link typed but not added is still a link the user meant. Committing
        it here is what stops the commonest way to lose one: filling the box
        and pressing Save without noticing the plus.

        It belongs to `values` rather than to the save handler because every
        caller that saves has the same problem, and one of them would forget.
      */
      const pending = draftLink.trim();
      const allLinks = pending.length > 0 && !links.includes(pending)
        ? [...links, pending]
        : links;

      return {
        name: name.trim(),
        muscleGroupId: groupId,
        equipment: equipment.trim(),
        description: description.trim(),
        links: allLinks,
        measurementKind,
      };
    },
  };
}
