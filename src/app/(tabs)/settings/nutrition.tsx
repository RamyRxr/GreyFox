import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import {
  AddButton, Card, CardLabel, NameDialog, Row, Screen, ScreenHeader,
} from '@/components';
import {
  useAddNutritionField, useArchiveNutritionField, useArchivedNutritionFields,
  useNutritionFields, useRestoreNutritionField,
} from '@/features/nutrition';
import { colors, typography } from '@/theme';

/**
 * `settings-nutrition` — added, because the prototype has no such screen.
 *
 * Hours are configured in `settings-home`, gym in `settings-gym`, cardio in
 * `settings-cardio` — nutrition had nowhere at all, which left `unit`,
 * `dailyTarget` and ordering unreachable even though the schema carries them.
 */
export default function NutritionSettingsScreen() {
  const fields = useNutritionFields();
  const archived = useArchivedNutritionFields();
  const addField = useAddNutritionField();
  const archiveField = useArchiveNutritionField();
  const restoreField = useRestoreNutritionField();
  const [adding, setAdding] = useState(false);

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Nutrition" />

      <Card>
        <CardLabel>Fields</CardLabel>
        {fields.map((field) => (
          <Row
            key={field.id}
            label={field.name}
            sub={
              field.dailyTarget
                ? `Target ${field.dailyTarget.toLocaleString()} ${field.unit} per day`
                : 'No daily target'
            }
            value={field.unit}
          />
        ))}
      </Card>

      <AddButton label="Add field" onPress={() => setAdding(true)} />

      <Card>
        <CardLabel>Archive</CardLabel>
        {archived.length === 0 ? (
          <Row label="Nothing archived" sub="Archived fields keep their history" />
        ) : (
          archived.map((field) => (
            <Row
              key={field.id}
              label={field.name}
              sub="Hidden from Today, still in history"
              value="Restore"
              onPress={() => restoreField(field.id)}
            />
          ))
        )}
        {fields.length > 1 ? (
          <Row
            label={`Archive ${fields[fields.length - 1].name}`}
            danger
            onPress={() => archiveField(fields[fields.length - 1].id)}
          />
        ) : null}
      </Card>

      <Text style={styles.note}>
        Fields are entirely yours — rename, reorder or archive them at any time.
        Archiving keeps every day you have already logged.
      </Text>

      <NameDialog
        visible={adding}
        title="New nutrition field"
        label="Name"
        placeholder="Fibre"
        secondLabel="Unit"
        secondPlaceholder="g"
        onCancel={() => setAdding(false)}
        onSubmit={(name, unit) => {
          addField(name, unit || 'g');
          setAdding(false);
        }}
      />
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
