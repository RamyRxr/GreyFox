import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AddButton, Card, CardLabel, NameDialog, Row, Screen, ScreenHeader, Toggle,
} from '@/components';
import {
  useAddHourCategory, useAllHourCategories, useArchiveHourCategory,
  useArchivedHourCategories, useRestoreHourCategory,
} from '@/features/hours';
import { categoryColors, colors, spacing, typography } from '@/theme';

/**
 * `settings-home` — the hours categories.
 *
 * Archiving rather than deleting is the important behaviour. Deleting a
 * category logged against for months would take those months of history with
 * it; archiving hides it from Today and from pickers while every past chart
 * stays intact, and it can be brought back.
 */
export default function HomeSettingsScreen() {
  const all = useAllHourCategories();
  const archived = useArchivedHourCategories();
  const addCategory = useAddHourCategory();
  const archiveCategory = useArchiveHourCategory();
  const restoreCategory = useRestoreHourCategory();

  const [adding, setAdding] = useState(false);
  const [onGraph, setOnGraph] = useState<Record<string, boolean>>({});

  const live = all.filter((category) => !category.archivedAt);

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Hours & graphs" />

      <Card>
        <CardLabel>Categories</CardLabel>
        {live.map((category) => (
          <Row
            key={category.id}
            label={category.name}
            sub={
              category.targetHoursPerDay
                ? `Target ${category.targetHoursPerDay} h/day`
                : 'No daily target'
            }
            icon={<View style={[styles.dot, { backgroundColor: category.color }]} />}
            right={
              <Toggle
                value={onGraph[category.id] ?? category.showOnGraph}
                onValueChange={(value) =>
                  setOnGraph((current) => ({ ...current, [category.id]: value }))
                }
                label={`Show ${category.name} on graph`}
              />
            }
          />
        ))}
      </Card>

      <AddButton label="Add category" onPress={() => setAdding(true)} />

      <Card>
        <CardLabel>Archive</CardLabel>
        {archived.length === 0 ? (
          <Row label="Nothing archived" sub="Archived categories keep their history" />
        ) : (
          archived.map((category) => (
            <Row
              key={category.id}
              label={category.name}
              sub="Hidden from Today, still in history"
              value="Restore"
              onPress={() => restoreCategory(category.id)}
            />
          ))
        )}
        {live.length > 1 ? (
          <Row
            label={`Archive ${live[live.length - 1].name}`}
            danger
            onPress={() => archiveCategory(live[live.length - 1].id)}
          />
        ) : null}
      </Card>

      <Card>
        <CardLabel>Palette</CardLabel>
        <View style={styles.swatches}>
          {categoryColors.map((color) => (
            <View key={color} style={[styles.swatch, { backgroundColor: color }]} />
          ))}
        </View>
        <Text style={styles.note}>
          New categories take the next colour in this list, so a fresh one is
          never the same as its neighbour.
        </Text>
      </Card>

      <NameDialog
        visible={adding}
        title="New hours category"
        label="Name"
        placeholder="Reading"
        onCancel={() => setAdding(false)}
        onSubmit={(name) => {
          addCategory(name, categoryColors[live.length % categoryColors.length]);
          setAdding(false);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  swatches: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  swatch: { width: 26, height: 26, borderRadius: 13 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    lineHeight: 15,
  },
});
