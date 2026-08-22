import { StyleSheet, Text } from 'react-native';

import { AddButton, Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { nutritionFields } from '@/mocks';
import { colors, typography } from '@/theme';

/**
 * `settings-nutrition` — added, because the prototype has no such screen.
 *
 * Hours are configured in `settings-home`, gym in `settings-gym`, cardio in
 * `settings-cardio` — nutrition had nowhere at all, which left `unit`,
 * `dailyTarget` and ordering unreachable even though the schema carries them.
 */
export default function NutritionSettingsScreen() {
  return (
    <Screen>
      <ScreenHeader back kicker="Settings" title="Nutrition" />

      <Card>
        <CardLabel>Fields</CardLabel>
        {nutritionFields.map((field) => (
          <Row
            key={field.id}
            label={field.name}
            sub={
              field.dailyTarget
                ? `Target ${field.dailyTarget.toLocaleString()} ${field.unit} per day`
                : 'No daily target'
            }
            value={field.unit}
            onPress={() => {}}
          />
        ))}
      </Card>

      <AddButton label="Add field" />

      <Card>
        <CardLabel>Archive</CardLabel>
        <Row
          label="Archived fields"
          sub="Hidden from Today, still shown in history"
          value="0"
          onPress={() => {}}
        />
      </Card>

      <Text style={styles.note}>
        Fields are entirely yours — rename, reorder or archive them at any time.
        Archiving keeps every day you have already logged.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
