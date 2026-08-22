import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button, Card, CardLabel, Chip, ChipRow, Field, Screen, ScreenHeader,
} from '@/components';
import { cardioPresets } from '@/mocks';
import { spacing } from '@/theme';

/**
 * `cardio-type-new` — add an activity, from a preset or from scratch.
 *
 * Weekly goals live here rather than on the session, because "15 km a week"
 * is a property of the activity. Per-session targets are a separate idea and
 * are set in `record-setup`.
 */
export default function NewCardioTypeScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [distanceGoal, setDistanceGoal] = useState('');
  const [sessionGoal, setSessionGoal] = useState('');

  return (
    <Screen>
      <ScreenHeader back kicker="Cardio" title="Add activity" />

      <Card>
        <CardLabel>Start from a preset</CardLabel>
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

      <Card>
        <CardLabel>Details</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Running" />
          <Field
            label="Description"
            multiline
            value={description}
            onChangeText={setDescription}
            placeholder="Easy pace, usually evenings."
          />
        </View>
      </Card>

      <Card>
        <CardLabel>Weekly goals — optional</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field
            label="Distance"
            suffix="km"
            keyboardType="decimal-pad"
            value={distanceGoal}
            onChangeText={setDistanceGoal}
            placeholder="15"
          />
          <Field
            label="Sessions"
            suffix="per week"
            keyboardType="numeric"
            value={sessionGoal}
            onChangeText={setSessionGoal}
            placeholder="4"
          />
        </View>
      </Card>

      <Button label="Save activity" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 12, paddingBottom: 12 },
  fields: { gap: spacing.md },
});
