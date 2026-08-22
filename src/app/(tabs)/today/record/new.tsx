import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Button, Card, CardLabel, Chip, ChipRow, Field, Screen, ScreenHeader,
} from '@/components';
import { useCardioTypes } from '@/features/cardio';
import { colors, spacing, typography } from '@/theme';

/**
 * `record-setup` — choose an activity and optionally set targets, then start.
 *
 * Targets are per-record and optional. They belong on the session rather than
 * on the activity type, because "today I want 5 km" is a different idea from
 * the weekly goal configured in `settings-cardio`.
 */
export default function NewRecordScreen() {
  const router = useRouter();
  const types = useCardioTypes();
  const [typeId, setTypeId] = useState(types[0]?.id ?? '');
  const [distance, setDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [calories, setCalories] = useState('');

  const start = () =>
    router.push({
      pathname: '/today/record/live',
      // Targets travel as route params rather than being written to the store:
      // nothing is persisted until the session is finished and saved.
      params: { typeId, distance, duration, calories },
    });

  return (
    <Screen>
      <ScreenHeader variant="modal" kicker="Cardio" title="New record" />

      <Card>
        <CardLabel>Activity</CardLabel>
        <View style={styles.pad}>
          <ChipRow>
            {types.map((type) => (
              <Chip
                key={type.id}
                label={type.name}
                selected={type.id === typeId}
                onPress={() => setTypeId(type.id)}
              />
            ))}
          </ChipRow>
        </View>
      </Card>

      <Card>
        <CardLabel>Targets — optional</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field
            label="Distance" suffix="km" keyboardType="decimal-pad"
            value={distance} onChangeText={setDistance} placeholder="5.0"
          />
          <Field
            label="Duration" suffix="min" keyboardType="numeric"
            value={duration} onChangeText={setDuration} placeholder="30"
          />
          <Field
            label="Calories" suffix="kcal" keyboardType="numeric"
            value={calories} onChangeText={setCalories} placeholder="350"
          />
        </View>
      </Card>

      <Button label="Start recording" onPress={start} />
      <Text style={styles.hint}>
        The phone tracks time, distance, speed and route by GPS. Leave targets
        empty to just record.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 12, paddingBottom: 12 },
  fields: { gap: spacing.md },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
});
