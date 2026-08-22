import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AddButton, Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { Toggle } from '@/components/toggle';
import { hourCategories } from '@/mocks';
import { categoryColors, colors, spacing, typography } from '@/theme';

/**
 * `settings-home` — the hours categories.
 *
 * Archiving rather than deleting is the important behaviour here. Deleting a
 * category logged against for months would take those months of history with
 * it; archiving hides it from Today and from pickers while every past chart
 * stays intact. Real deletion is offered only when a category has no entries.
 */
export default function HomeSettingsScreen() {
  const [visible, setVisible] = useState<Record<string, boolean>>(
    Object.fromEntries(hourCategories.map((category) => [category.id, category.showOnGraph])),
  );

  return (
    <Screen>
      <ScreenHeader back kicker="Settings" title="Hours & graphs" />

      <Card>
        <CardLabel>Categories</CardLabel>
        {hourCategories.map((category) => (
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
                value={visible[category.id]}
                onValueChange={(value) =>
                  setVisible((current) => ({ ...current, [category.id]: value }))
                }
                label={`Show ${category.name} on graph`}
              />
            }
          />
        ))}
      </Card>

      <AddButton label="Add category" />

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

      <Card>
        <CardLabel>Archive</CardLabel>
        <Row
          label="Archived categories"
          sub="Hidden from Today, still shown in history"
          value="0"
          onPress={() => {}}
        />
      </Card>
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
