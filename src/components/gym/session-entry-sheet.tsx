import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { SheetFrame } from '../layout/sheet-frame';
import { AddButton, Button } from '../ui/button';
import { Field } from '../ui/field';
import { SetCard } from './set-card';
import { toWorkoutSets } from '@/features/gym';
import { useStrings } from '@/i18n';
import {
  draftsFromSets, withNewPart, withNewSet, withoutPart, withoutSet, withPartValue,
} from '@/lib';
import { makeStyles, typography } from '@/theme';
import type { DraftPart, DraftSet, MeasurementKind, WorkoutSession, WorkoutSet } from '@/types';

type Entry = WorkoutSession['entries'][number];

interface Props {
  /** The exercise being corrected; null closes the sheet. */
  entry: Entry | null;
  basis: MeasurementKind;
  onClose: () => void;
  onSave: (sets: WorkoutSet[], note: string) => void;
}

/**
 * Corrects one exercise inside a finished session.
 *
 * **The same set cards as the live logger**, fed the same drafts and saved
 * through the same `toWorkoutSets` — so a corrected session is stored exactly
 * the way a finished one is, and a drop set stays a drop set. Typing a weight
 * here behaves the way it does mid-workout.
 *
 * Mount it with `key={entry.id}` so each exercise starts from its own sets.
 */
export function SessionEntrySheet({ entry, basis, onClose, onSave }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.gym.session;

  const [sets, setSets] = useState<DraftSet[]>(() =>
    entry ? draftsFromSets(entry.sets, t.numbers.decimal) : []);
  const [note, setNote] = useState(entry?.note ?? '');

  if (!entry) return null;

  const finished = toWorkoutSets({ exerciseId: entry.exerciseId, sets, note, done: false });

  const remove = () => {
    Alert.alert(words.removeTitle(entry.name), words.removeBody, [
      { text: t.common.cancel, style: 'cancel' },
      { text: words.removeExercise, style: 'destructive', onPress: () => onSave([], note) },
    ]);
  };

  // Saving with nothing left is a removal, so it asks the same question first.
  const save = () => (finished.length > 0 ? onSave(finished, note) : remove());

  const change = (index: number, partIndex: number, key: keyof DraftPart, text: string) =>
    setSets((current) => withPartValue(current, index, partIndex, key, text));

  return (
    <SheetFrame
      visible
      title={words.editTitle}
      subtitle={entry.name}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" label={t.common.cancel} onPress={onClose} style={styles.action} />
          <Button label={t.common.save} onPress={save} style={styles.action} />
        </>
      }
    >
      {sets.map((set, index) => (
        <SetCard
          key={index}
          index={index}
          set={set}
          bodyweight={basis === 'bodyweight'}
          added={basis === 'bodyweight_plus'}
          suggestion={null}
          onChange={(partIndex, key, text) => change(index, partIndex, key, text)}
          onAddPart={() => setSets((current) => withNewPart(current, index))}
          onRemovePart={(partIndex) => setSets((current) => withoutPart(current, index, partIndex))}
          onRepeat={() => undefined}
          onRemove={() => setSets((current) => withoutSet(current, index))}
        />
      ))}

      <AddButton
        label={t.workout.logger.addSet(sets.length + 1)}
        onPress={() => setSets((current) => withNewSet(current))}
      />

      {finished.length === 0 ? <Text style={styles.hint}>{words.noSetsLeft}</Text> : null}

      <Field label={words.noteLabel} value={note} onChangeText={setNote} multiline />

      <View style={styles.danger}>
        <Button variant="danger" label={words.removeExercise} onPress={remove} />
      </View>
    </SheetFrame>
  );
}

const useStyles = makeStyles((t) => ({
  action: { flex: 1 },
  hint: { ...typography.caption, color: t.colors.textMuted, textAlign: 'center' },
  danger: { marginTop: t.spacing.md },
}));
