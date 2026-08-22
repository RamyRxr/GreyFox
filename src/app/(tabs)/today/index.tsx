import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, ClockIcon, ForkKnifeIcon, SneakerMoveIcon } from 'phosphor-react-native';

import {
  AddButton, AddCell, Card, CardLabel, Grid, GridCell, Screen, ScreenHeader,
} from '@/components';
import {
  hourCategories, nutritionFields, streak, todayHours, todayNutrition, todayWorkout,
} from '@/mocks';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * `today` — the app's home screen and its only real write surface.
 *
 * `today-edit` in the prototype is not a separate screen: it is this one with
 * `editing` flipped, which swaps each cell's colour dot for a remove button.
 * Keeping it as state rather than a route avoids maintaining two copies of a
 * screen that differ by one affordance.
 */
export default function TodayScreen() {
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  const loggedCount = todayWorkout.rows.filter((row) => row.done).length;

  return (
    <Screen>
      <ScreenHeader kicker="Tuesday · Aug 19" title="Good morning" streak={streak} />

      <Card highlighted={editing}>
        <CardLabel
          icon={<ClockIcon size={14} color={colors.textMuted} />}
          action={
            <Pressable onPress={() => setEditing((value) => !value)} hitSlop={8}>
              <Text style={styles.link}>{editing ? 'Done' : 'Edit'}</Text>
            </Pressable>
          }
        >
          Hours
        </CardLabel>
        <Grid>
          {hourCategories.map((category) => {
            const hours = todayHours[category.id];
            return (
              <GridCell
                key={category.id}
                label={category.name}
                color={category.color}
                editing={editing}
                value={hours === undefined ? null : `${hours.toFixed(1)} h`}
              />
            );
          })}
          <AddCell label="Add category" />
        </Grid>
      </Card>

      <Card>
        <CardLabel icon={<ForkKnifeIcon size={14} color={colors.textMuted} />}>
          Nutrition
        </CardLabel>
        <Grid>
          {nutritionFields.map((field) => {
            const value = todayNutrition[field.id];
            return (
              <GridCell
                key={field.id}
                label={field.name}
                value={
                  value === undefined
                    ? null
                    : `${value.toLocaleString()}${field.unit === 'kcal' ? '' : ` ${field.unit}`}`
                }
              />
            );
          })}
        </Grid>
      </Card>

      <View style={styles.pair}>
        <SummaryCard
          icon={<BarbellIcon size={19} color={colors.accent} />}
          title="Gym"
          sub={`${todayWorkout.templateName} · ${loggedCount}/${todayWorkout.rows.length}`}
          onPress={() => router.push('/today/workout')}
        />
        <SummaryCard
          icon={<SneakerMoveIcon size={19} color={colors.textSecondary} />}
          title="Cardio"
          sub="Not started"
          onPress={() => router.push('/today/record/new')}
        />
      </View>

      <AddButton label="Add section" />
    </Screen>
  );
}

interface SummaryProps {
  icon: React.ReactNode;
  title: string;
  sub: string;
  onPress: () => void;
}

/** The two small tap targets that lead out of Today into a logging flow. */
function SummaryCard({ icon, title, sub, onPress }: SummaryProps) {
  return (
    <Pressable style={styles.summary} onPress={onPress} accessibilityRole="button">
      {icon}
      <Text style={styles.summaryTitle}>{title}</Text>
      <Text style={styles.summarySub}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { ...typography.label, color: colors.accent },
  pair: { flexDirection: 'row', gap: spacing.sm },
  summary: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: 9,
    paddingHorizontal: 12,
    gap: 2,
  },
  summaryTitle: { fontSize: 13.5, fontWeight: '500', color: colors.text, marginTop: 4 },
  summarySub: { ...typography.caption, color: colors.textMuted },
});
