import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, ClockIcon, ForkKnifeIcon, PencilSimpleIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import { Card, CardLabel, EmptyState, Row, Screen, ScreenHeader } from '@/components';
import { useHourCategories, useHourEntries } from '@/features/hours';
import { useNutritionEntries, useNutritionFields } from '@/features/nutrition';
import { useCardioSessions } from '@/features/cardio';
import { summariseEntry, useExercises, useWorkout } from '@/features/gym';
import { formatDuration, formatKm, todayKey } from '@/lib';
import { colors, spacing, typography } from '@/theme';

/**
 * `day-details` — everything logged on one day, across all four domains.
 *
 * Reached by tapping a point on any chart. Read-only in the prototype; the
 * pencil here routes to the backfill screen, which is what makes a missed or
 * mistyped day fixable at all.
 *
 * Each card renders only if that domain has something for the day. An earlier
 * version always drew a cardio card, which claimed a session on days with none.
 */
export default function DayDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date: string }>();
  const date = params.date ?? todayKey();

  const categories = useHourCategories();
  const hourEntries = useHourEntries(date);
  const fields = useNutritionFields();
  const nutritionEntries = useNutritionEntries(date);
  const workout = useWorkout();
  const exercises = useExercises();
  const sessions = useCardioSessions().filter((session) => session.sessionDate === date);

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const loggedExercises = workout.entries
    .map((entry) => ({ entry, summary: summariseEntry(entry, byId.get(entry.exerciseId)) }))
    .filter((row) => row.summary !== null);

  const totalHours = Object.values(hourEntries).reduce((sum, hours) => sum + hours, 0);
  const hasHours = Object.keys(hourEntries).length > 0;
  const hasNutrition = Object.keys(nutritionEntries).length > 0;
  const isToday = date === todayKey();
  const empty = !hasHours && !hasNutrition && sessions.length === 0
    && (!isToday || loggedExercises.length === 0);

  return (
    <Screen>
      <ScreenHeader
        back
        kicker="Day details"
        title={date}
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

      {empty ? (
        <Card>
          <EmptyState
            title="Nothing logged on this day"
            hint="Tap the pencil to fill it in."
          />
        </Card>
      ) : null}

      {hasHours ? (
        <Card>
          <CardLabel icon={<ClockIcon size={14} color={colors.textMuted} />}>
            Hours · {totalHours.toFixed(1)} h
          </CardLabel>
          {categories.map((category) => {
            const hours = hourEntries[category.id];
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
      ) : null}

      {hasNutrition ? (
        <Card>
          <CardLabel icon={<ForkKnifeIcon size={14} color={colors.textMuted} />}>
            Nutrition
          </CardLabel>
          {fields.map((field) => {
            const value = nutritionEntries[field.id];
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
      ) : null}

      {isToday && loggedExercises.length > 0 ? (
        <Card>
          <CardLabel icon={<BarbellIcon size={14} color={colors.textMuted} />}>
            Gym · {workout.templateName ?? 'Workout'}
          </CardLabel>
          {loggedExercises.map(({ entry, summary }) => (
            <Row
              key={entry.exerciseId}
              label={byId.get(entry.exerciseId)?.name ?? 'Exercise'}
              sub={summary ?? undefined}
            />
          ))}
        </Card>
      ) : null}

      {sessions.length > 0 ? (
        <Card>
          <CardLabel icon={<SneakerMoveIcon size={14} color={colors.textMuted} />}>
            Cardio
          </CardLabel>
          {sessions.map((session) => (
            <Row
              key={session.id}
              label={session.title ?? 'Session'}
              sub={formatDuration(session.durationSeconds)}
              value={formatKm(session.distanceM)}
            />
          ))}
        </Card>
      ) : null}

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
