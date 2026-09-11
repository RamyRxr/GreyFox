import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  ArchiveIcon, CarrotIcon, PencilSimpleIcon, QuestionIcon,
} from 'phosphor-react-native';

import {
  Card, NutritionFieldsCard, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import {
  useAddNutritionField, useArchiveNutritionField, useArchivedNutritionFields,
  useNutritionFields, useRestoreAllNutritionFields, useRestoreNutritionField,
  useUpdateNutritionField,
} from '@/features/nutrition';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * The values nutrition is measured in — Kcal, Protein, anything added later.
 *
 * This screen used to be the food library with the values bolted to the
 * bottom, which put two different jobs on one page: defining what you measure,
 * and cataloguing what you have measured. They belong apart. Foods and meals
 * moved to their own screen; what is left here is only the definitions, their
 * archive, and what the controls do.
 *
 * A value is not just a column on a food. It is a colour on the Today grid, a
 * slice of a bar, a line on the Home chart and a target to aim at — which is
 * why it earns a screen rather than a footnote.
 */
export default function NutritionSettingsScreen() {
  const fields = useNutritionFields();
  const archivedFields = useArchivedNutritionFields();
  const addField = useAddNutritionField();
  const updateField = useUpdateNutritionField();
  const archiveField = useArchiveNutritionField();
  const restoreField = useRestoreNutritionField();
  const restoreAllFields = useRestoreAllNutritionFields();

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Nutrition"
        subtitle={`Settings · ${fields.length} value${fields.length === 1 ? '' : 's'} tracked`}
      />

      <SectionDivider
        label="Values tracked"
        icon={<CarrotIcon size={13} color={colors.textSecondary} />}
        value={fields.length > 0 ? String(fields.length) : undefined}
      />

      <NutritionFieldsCard
        fields={fields}
        archived={archivedFields}
        onAdd={addField}
        onUpdate={updateField}
        onArchive={archiveField}
        onRestore={restoreField}
        onRestoreAll={restoreAllFields}
      />

      {/*
        What the two controls on each row do. Both are icons with no label, and
        the difference between archiving and deleting is the single most
        important thing to understand here — get it wrong and you would expect
        months of meals to disappear.
      */}
      <SectionDivider
        label="What the controls do"
        icon={<QuestionIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Legend
          icon={<PencilSimpleIcon size={16} color={colors.accent} />}
          title="Edit"
          body="Rename the value, choose its unit, set a daily target and pick its colour. The colour is what identifies it everywhere — the dot on Today, its slice of the bar, its line on the chart."
        />
        <Legend
          icon={<ArchiveIcon size={16} color={colors.textSecondary} />}
          title="Archive"
          body="Hides it from Today and from foods without touching a single meal you have logged. Past charts keep it, and it can be restored above. This is not delete, and there is no delete."
        />

      </Card>

      <Text style={styles.note}>
        Foods and saved meals live under Settings → Foods &amp; Meals. A food is
        a row of numbers under these values, so these come first.
      </Text>
    </Screen>
  );
}

/** One row of the control legend: an icon, a name, and what it actually does. */
function Legend({
  icon, title, body,
}: {
  icon: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.legend}>
      <View style={styles.legendIcon}>{icon}</View>
      <View style={styles.legendText}>
        <Text style={styles.legendTitle}>{title}</Text>
        <Text style={styles.legendBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  legendIcon: {
    width: 30, height: 30, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  legendText: { flex: 1, gap: 3 },
  /*
    A title and its explanation, at two different sizes.

    Both were 14pt regular, which is what `typography.label` and
    `typography.caption` both resolve to — so the heading and the paragraph
    under it were typographically identical and the card read as a wall. The
    title leads at 13.5 semibold, the body follows at 12 with the line height
    a paragraph needs.
  */
  legendTitle: {
    ...typography.label,
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: colors.text,
  },
  legendBody: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17.5,
  },
  note: {
    ...typography.caption,
    fontSize: 11.5,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },
});
