import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AddButton, Card, CardLabel, Row, Screen, ScreenHeader, Segmented,
} from '@/components';
import { muscleGroups, workoutTemplates } from '@/mocks';
import { colors, spacing, typography } from '@/theme';

const REST = ['60', '90', '120', '180'] as const;

/** `settings-gym` — templates, the rest timer, and muscle group order. */
export default function GymSettingsScreen() {
  const [rest, setRest] = useState<(typeof REST)[number]>('90');

  return (
    <Screen>
      <ScreenHeader back kicker="Settings" title="Gym" />

      <Card>
        <CardLabel>Workout templates</CardLabel>
        {workoutTemplates.map((template) => (
          <Row
            key={template.id}
            label={template.name}
            sub={
              template.exerciseIds.length === 0
                ? 'Empty — add exercises'
                : `${template.exerciseIds.length} exercises`
            }
            onPress={() => {}}
          />
        ))}
      </Card>

      <AddButton label="New template" />

      <Card>
        <CardLabel>Rest timer</CardLabel>
        <Row
          label="Default rest"
          sub="Counts down between sets and keeps running across tabs"
          right={<Segmented options={REST} value={rest} onChange={setRest} />}
        />
      </Card>

      <Card>
        <CardLabel>Muscle groups</CardLabel>
        {muscleGroups.map((group) => (
          <Row key={group.id} label={group.name} value="Reorder" onPress={() => {}} />
        ))}
      </Card>

      <View>
        <Text style={styles.note}>
          The seven groups are fixed — they can be reordered and renamed, but
          not added to or removed. Everything else in the app is yours to define.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingHorizontal: spacing.md,
  },
});
