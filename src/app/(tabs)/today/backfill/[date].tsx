import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ClockIcon, ForkKnifeIcon } from 'phosphor-react-native';

import {
  Button, Card, CardLabel, Grid, GridCell, Screen, ScreenHeader,
} from '@/components';
import { hourCategories, nutritionFields } from '@/mocks';
import { colors, typography } from '@/theme';

/**
 * Log a past day.
 *
 * Added because the prototype has no way to fill in a missed day: `today` is
 * always the current date and `day-details` is read-only. The schema always
 * supported it — every entry table is keyed on an arbitrary `entry_date` —
 * so this screen is the missing half, not a change to the data model.
 *
 * Reached from `day-details`, which knows the date the user tapped.
 */
export default function LogPastDayScreen() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const [saved, setSaved] = useState(false);

  return (
    <Screen>
      <ScreenHeader back kicker="Backfill" title={date ?? 'Pick a day'} />
      <Text style={styles.note}>
        Filling in a day you missed. Anything already logged for this date is
        shown and can be corrected.
      </Text>

      <Card>
        <CardLabel icon={<ClockIcon size={14} color={colors.textMuted} />}>Hours</CardLabel>
        <Grid>
          {hourCategories.map((category) => (
            <GridCell
              key={category.id}
              label={category.name}
              color={category.color}
              value={null}
            />
          ))}
        </Grid>
      </Card>

      <Card>
        <CardLabel icon={<ForkKnifeIcon size={14} color={colors.textMuted} />}>
          Nutrition
        </CardLabel>
        <Grid>
          {nutritionFields.map((field) => (
            <GridCell key={field.id} label={field.name} value={null} />
          ))}
        </Grid>
      </Card>

      <Button
        label={saved ? 'Saved' : 'Save day'}
        onPress={() => setSaved(true)}
      />
      <Pressable>
        <Text style={styles.link}>Clear everything for this day</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { ...typography.caption, color: colors.textMuted, lineHeight: 16 },
  link: { ...typography.label, color: '#d98fa8', textAlign: 'center', paddingVertical: 8 },
});
