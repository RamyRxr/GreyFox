import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { PencilSimpleIcon, SparkleIcon, TargetIcon } from 'phosphor-react-native';

import {
  Button, Card, CardLabel, Chip, ChipRow, Field, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import { useAddCardioType, useCardioPresets } from '@/features/cardio';
import { parseNumber } from '@/lib';
import { colors, makeStyles } from '@/theme';

/**
 * `cardio-type-new` — add an activity, from a preset or from scratch.
 *
 * Weekly goals live here rather than on the session, because "15 km a week" is
 * a property of the activity. Per-session targets are a separate idea, set in
 * `record-setup`.
 */
export default function NewCardioTypeScreen() {
  const styles = useStyles();

  const router = useRouter();
  const addCardioType = useAddCardioType();
  const cardioPresets = useCardioPresets();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [distanceGoal, setDistanceGoal] = useState('');
  const [sessionGoal, setSessionGoal] = useState('');

  const save = () => {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the activity a name before saving.');
      return;
    }
    const km = parseNumber(distanceGoal);
    addCardioType({
      name: name.trim(),
      description: description.trim(),
      // Goals are stored in metres — the canonical unit — not kilometres.
      weeklyDistanceGoalM: km === null ? null : Math.round(km * 1000),
      weeklySessionGoal: parseNumber(sessionGoal),
    });
    router.back();
  };

  return (
    <Screen>
      <ScreenHeader variant="modal" subtitle="Cardio" title="Add activity" />

      <SectionDivider
        label="Presets"
        icon={<SparkleIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <CardLabel>Start from one of these</CardLabel>
        <View style={styles.pad}>
          <ChipRow>
            {cardioPresets.map((preset) => (
              <Chip
                key={preset}
                label={preset}
                selected={name === preset}
                onPress={() => setName(preset)}
              />
            ))}
          </ChipRow>
        </View>
      </Card>

      <SectionDivider
        label="Details"
        icon={<PencilSimpleIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <View style={[styles.pad, styles.fields]}>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Running" />
          <Field
            label="Description" multiline value={description} onChangeText={setDescription}
            placeholder="Easy pace, usually evenings."
          />
        </View>
      </Card>

      <SectionDivider
        label="Weekly goals"
        icon={<TargetIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <CardLabel>Optional</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field
            label="Distance" suffix="km" keyboardType="decimal-pad"
            value={distanceGoal} onChangeText={setDistanceGoal} placeholder="15"
          />
          <Field
            label="Sessions" suffix="per week" keyboardType="numeric"
            value={sessionGoal} onChangeText={setSessionGoal} placeholder="4"
          />
        </View>
      </Card>

      <Button label="Save activity" onPress={save} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  pad: { paddingHorizontal: 12, paddingBottom: 12 },
  fields: { gap: t.spacing.md },
}));
