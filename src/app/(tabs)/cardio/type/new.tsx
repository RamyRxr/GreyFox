import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { SparkleIcon } from 'phosphor-react-native';

import {
  Button, Card, CardLabel, Chip, ChipRow, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import { CardioTypeForm, type CardioTypeDraft } from '@/components/cardio/cardio-type-form';
import { useAddCardioType, useCardioPresets } from '@/features/cardio';
import { useStrings } from '@/i18n';
import { parseNumber } from '@/lib';
import { colors, makeStyles } from '@/theme';

const EMPTY: CardioTypeDraft = {
  name: '', description: '', kind: 'walking', distanceGoal: '', sessionGoal: '',
};

/**
 * `cardio-type-new` — add an activity, from a preset or from scratch.
 *
 * A preset fills the name **and the kind**: picking "Ride Bike" and leaving
 * it priced as a walk would be the one error the kind exists to prevent. The
 * kind stays editable below it, for the preset that is close but not quite.
 *
 * Weekly goals live here rather than on the session, because "15 km a week" is
 * a property of the activity. Per-session targets are chosen when a session
 * starts.
 */
export default function NewCardioTypeScreen() {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.newType;

  const router = useRouter();
  const addCardioType = useAddCardioType();
  const cardioPresets = useCardioPresets();

  const [draft, setDraft] = useState<CardioTypeDraft>(EMPTY);

  const save = () => {
    if (draft.name.trim().length === 0) {
      Alert.alert(t.cardio.typeForm.nameRequired, words.nameMissing);
      return;
    }
    const km = parseNumber(draft.distanceGoal);
    const id = addCardioType({
      name: draft.name.trim(),
      description: draft.description.trim(),
      kind: draft.kind,
      // Goals are stored in metres — the canonical unit — not kilometres.
      weeklyDistanceGoalM: km === null ? null : Math.round(km * 1000),
      weeklySessionGoal: parseNumber(draft.sessionGoal),
    });
    // `guard` has already said why if the write failed; stay on the form so nothing typed is lost.
    if (id !== undefined) router.back();
  };

  return (
    <Screen>
      <ScreenHeader variant="modal" subtitle={t.tabs.cardio} title={words.title} />

      <SectionDivider label={words.presets} icon={<SparkleIcon size={13} color={colors.textSecondary} />} />
      <Card>
        <CardLabel>{words.presetsNote}</CardLabel>
        <View style={styles.pad}>
          <ChipRow>
            {cardioPresets.map((preset) => (
              <Chip
                key={preset.name}
                label={preset.name}
                selected={draft.name === preset.name}
                onPress={() => setDraft({ ...draft, name: preset.name, kind: preset.kind })}
              />
            ))}
          </ChipRow>
        </View>
      </Card>

      <CardioTypeForm draft={draft} onChange={setDraft} />

      <Button label={words.save} onPress={save} />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  pad: { paddingHorizontal: 12, paddingBottom: 12 },
}));
