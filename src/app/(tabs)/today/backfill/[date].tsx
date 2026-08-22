import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { ClockIcon, ForkKnifeIcon } from 'phosphor-react-native';

import { Card, CardLabel, Grid, GridCell, Screen, ScreenHeader } from '@/components';
import { useHourCategories, useHourEntries, useSetHourEntry } from '@/features/hours';
import {
  useNutritionEntries, useNutritionFields, useSetNutritionEntry,
} from '@/features/nutrition';
import { parseNumber, todayKey } from '@/lib';
import { colors, typography } from '@/theme';

/**
 * Log a past day.
 *
 * Added because the prototype has no way to fill in a missed day: `today` is
 * always the current date and `day-details` is read-only. The schema always
 * supported it — every entry table is keyed on an arbitrary `entryDate` — so
 * this is the missing half, not a change to the data model.
 *
 * It writes through the same hooks `today` uses, only with a different date.
 */
export default function LogPastDayScreen() {
  const params = useLocalSearchParams<{ date: string }>();
  const date = params.date ?? todayKey();

  const categories = useHourCategories();
  const hourEntries = useHourEntries(date);
  const setHourEntry = useSetHourEntry();

  const fields = useNutritionFields();
  const nutritionEntries = useNutritionEntries(date);
  const setNutritionEntry = useSetNutritionEntry();

  return (
    <Screen>
      <ScreenHeader variant="page" kicker="Backfill" title={date} />
      <Text style={styles.note}>
        Anything already logged for this date is shown and can be corrected.
        Clearing a field removes the entry rather than storing a zero.
      </Text>

      <Card>
        <CardLabel icon={<ClockIcon size={14} color={colors.textMuted} />}>Hours</CardLabel>
        <Grid>
          {categories.map((category) => (
            <GridCell
              key={category.id}
              label={category.name}
              color={category.color}
              unit="h"
              value={hourEntries[category.id] === undefined ? '' : String(hourEntries[category.id])}
              onChangeValue={(text) => setHourEntry(category.id, date, parseNumber(text))}
            />
          ))}
        </Grid>
      </Card>

      <Card>
        <CardLabel icon={<ForkKnifeIcon size={14} color={colors.textMuted} />}>
          Nutrition
        </CardLabel>
        <Grid>
          {fields.map((field) => (
            <GridCell
              key={field.id}
              label={field.name}
              unit={field.unit === 'kcal' ? undefined : field.unit}
              value={
                nutritionEntries[field.id] === undefined
                  ? ''
                  : String(nutritionEntries[field.id])
              }
              onChangeValue={(text) => setNutritionEntry(field.id, date, parseNumber(text))}
            />
          ))}
        </Grid>
      </Card>

      <Text style={styles.note}>
        Entries save as you type — there is no save button, because there is
        nothing to submit.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { ...typography.caption, color: colors.textMuted, lineHeight: 16 },
});
