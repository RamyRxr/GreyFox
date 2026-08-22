import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, ClockIcon, ForkKnifeIcon, PencilSimpleIcon, SneakerMoveIcon } from 'phosphor-react-native';

import { Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import {
  cardioSessions, hourCategories, nutritionFields, todayHours, todayNutrition, todayWorkout,
} from '@/mocks';
import { colors, spacing, typography } from '@/theme';

/**
 * `day-details` — everything logged on one day, across all four domains.
 *
 * Reached by tapping a point on any chart. Read-only in the prototype; the
 * edit action here routes to the backfill screen, which is what makes a
 * missed day fixable at all.
 */
export default function DayDetailsScreen() {
  const router = useRouter();
  const { date } = useLocalSearchParams<{ date: string }>();

  const totalHours = Object.values(todayHours).reduce((sum, hours) => sum + hours, 0);
  const session = cardioSessions[0];

  return (
    <Screen>
      <ScreenHeader
        back
        kicker="Day details"
        title={date ?? 'Day'}
        action={
          <Pressable
            onPress={() => router.push(`/today/backfill/${date}`)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Edit this day"
          >
            <PencilSimpleIcon size={18} color={colors.accent} />
          </Pressable>
        }
      />

      <Card>
        <CardLabel icon={<ClockIcon size={14} color={colors.textMuted} />}>
          Hours · {totalHours.toFixed(1)} h
        </CardLabel>
        {hourCategories.map((category) => {
          const hours = todayHours[category.id];
          if (hours === undefined) return null;
          return (
            <Row
              key={category.id}
              label={category.name}
              value={`${hours.toFixed(1)} h`}
              icon={<View style={[styles.dot, { backgroundColor: category.color }]} />}
            />
          );
        })}
      </Card>

      <Card>
        <CardLabel icon={<ForkKnifeIcon size={14} color={colors.textMuted} />}>
          Nutrition
        </CardLabel>
        {nutritionFields.map((field) => {
          const value = todayNutrition[field.id];
          if (value === undefined) return null;
          return (
            <Row
              key={field.id}
              label={field.name}
              value={`${value.toLocaleString()} ${field.unit}`}
            />
          );
        })}
      </Card>

      <Card>
        <CardLabel icon={<BarbellIcon size={14} color={colors.textMuted} />}>
          Gym · {todayWorkout.templateName}
        </CardLabel>
        {todayWorkout.rows
          .filter((row) => row.done)
          .map((row) => (
            <Row key={row.exerciseId} label={row.name} sub={row.done ?? undefined} />
          ))}
      </Card>

      <Card>
        <CardLabel icon={<SneakerMoveIcon size={14} color={colors.textMuted} />}>
          Cardio
        </CardLabel>
        <Row
          label={session.title ?? 'Session'}
          sub={`${Math.round(session.durationSeconds / 60)} min`}
          value={`${(session.distanceM / 1000).toFixed(2)} km`}
        />
      </Card>

      <Text style={styles.hint}>
        Tap the pencil to correct anything logged on this day.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4 },
  hint: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    paddingTop: spacing.xs,
  },
});
