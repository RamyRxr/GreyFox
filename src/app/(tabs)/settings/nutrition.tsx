import { Text } from 'react-native';
import {
  ArchiveIcon, CarrotIcon, PencilSimpleIcon, QuestionIcon,
} from 'phosphor-react-native';

import {
  Card, NutritionFieldsCard, Screen, ScreenHeader, SectionDivider,
  ControlLegend,
} from '@/components';
import {
  useAddNutritionField, useArchiveNutritionField, useArchivedNutritionFields,
  useNutritionFields, useNutritionTargets, useRestoreAllNutritionFields,
  useRestoreNutritionField, useSetNutritionTarget, useUpdateNutritionField,
} from '@/features/nutrition';
import { useStrings } from '@/i18n';
import { targetOn, todayKey } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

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
  const styles = useStyles();
  const t = useStrings();
  const words = t.settings.nutrition;

  const fields = useNutritionFields();
  const archivedFields = useArchivedNutritionFields();
  const addField = useAddNutritionField();
  const updateField = useUpdateNutritionField();
  const archiveField = useArchiveNutritionField();
  const restoreField = useRestoreNutritionField();
  const restoreAllFields = useRestoreAllNutritionFields();
  const history = useNutritionTargets();
  const setNutritionTarget = useSetNutritionTarget();

  /*
    No day on screen, so today's goals — and a goal saved here applies from
    today on. Past days keep theirs. See `lib/target-history.ts`.
  */
  const today = todayKey();
  const targetOf = (fieldId: string) => targetOn(history[fieldId], today);

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title={t.settings.hub.nutrition}
        subtitle={words.subtitle(t.tabs.settings, fields.length)}
        divider
        inline
      />

      <SectionDivider
        label={words.valuesTracked}
        icon={<CarrotIcon size={13} color={colors.textSecondary} />}
        value={fields.length > 0 ? String(fields.length) : undefined}
      />

      <NutritionFieldsCard
        fields={fields}
        archived={archivedFields}
        targetOf={targetOf}
        onAdd={addField}
        onUpdate={(id, { target, ...rest }) => {
          updateField(id, rest);
          setNutritionTarget(id, today, target);
        }}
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
        label={t.settings.controlsHeading}
        icon={<QuestionIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <ControlLegend
          icon={<PencilSimpleIcon size={16} color={colors.accent} />}
          title={t.common.edit}
          body={words.editLegend}
        />
        <ControlLegend
          icon={<ArchiveIcon size={16} color={colors.textSecondary} />}
          title={t.common.archive}
          body={words.archiveLegend}
        />

      </Card>

      <Text style={styles.note}>{words.note}</Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },
}));
