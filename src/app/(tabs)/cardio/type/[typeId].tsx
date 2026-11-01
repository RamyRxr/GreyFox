import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';

import { Button, Screen, ScreenHeader } from '@/components';
import { CardioTypeForm, type CardioTypeDraft } from '@/components/cardio/cardio-type-form';
import { useCardioType, useUpdateCardioType } from '@/features/cardio';
import { useStrings } from '@/i18n';
import { parseNumber } from '@/lib';
import { makeStyles, typography } from '@/theme';
import type { CardioType } from '@/types';

/**
 * Edit an activity: what Settings → Cardio opens when a row is tapped.
 *
 * This route used to be the activity's history page. That page is now the
 * activity window on the Cardio tab, and Settings kept linking here — so the
 * route became the thing a settings row should open: the activity's own
 * fields. It is also the only place a kind that `0010` guessed wrong, from a
 * name alone, can be put right.
 */
export default function EditCardioTypeScreen() {
  const { typeId } = useLocalSearchParams<{ typeId: string }>();
  const type = useCardioType(typeId);

  /*
    Keyed on the activity so the form's fields start from its saved values
    once the live query has them, rather than from the empty first render.
  */
  return type ? <EditForm key={type.id} type={type} /> : <Missing />;
}

function EditForm({ type }: { type: CardioType }) {
  const router = useRouter();
  const t = useStrings();
  const words = t.cardio.editType;
  const updateCardioType = useUpdateCardioType();

  const [draft, setDraft] = useState<CardioTypeDraft>(() => ({
    name: type.name,
    description: type.description ?? '',
    kind: type.kind,
    distanceGoal: type.weeklyDistanceGoalM === null ? '' : String(type.weeklyDistanceGoalM / 1000),
    sessionGoal: type.weeklySessionGoal === null ? '' : String(type.weeklySessionGoal),
  }));

  const save = () => {
    if (draft.name.trim().length === 0) {
      Alert.alert(t.cardio.typeForm.nameRequired, words.nameMissing);
      return;
    }
    const km = parseNumber(draft.distanceGoal);
    updateCardioType(type.id, {
      name: draft.name.trim(),
      description: draft.description.trim(),
      kind: draft.kind,
      weeklyDistanceGoalM: km === null ? null : Math.round(km * 1000),
      weeklySessionGoal: parseNumber(draft.sessionGoal),
    });
    router.back();
  };

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle={words.subtitle} title={type.name} />
      <CardioTypeForm draft={draft} onChange={setDraft} />
      <Button label={words.save} onPress={save} />
    </Screen>
  );
}

function Missing() {
  const styles = useStyles();
  const words = useStrings().cardio.editType;
  return (
    <Screen>
      <ScreenHeader variant="page" subtitle={words.subtitle} title={words.notFound} />
      <Text style={styles.missing}>{words.gone}</Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  missing: { ...typography.caption, color: t.colors.textMuted, textAlign: 'center' },
}));
