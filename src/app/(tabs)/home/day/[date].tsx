import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  BarbellIcon, ClockIcon, ForkKnifeIcon, PencilSimpleIcon, ScalesIcon,
  SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  Card, CardLabel, DayStrip, EmptyState, Row, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import { useHourCategories, useHourEntries } from '@/features/hours';
import { useMeals, useNutritionFields, useNutritionTotals } from '@/features/nutrition';
import { useCardioSessions } from '@/features/cardio';
import {
  measurementBasis, summariseEntry, useExercises, useMeasurementOptions, useWorkout,
} from '@/features/gym';
import { useWeightTrend } from '@/features/body';
import { useStrings } from '@/i18n';
import { isDateKey, todayKey } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { DateKey } from '@/types';

/**
 * `day-details` — everything logged on one day, across all four domains.
 *
 * The day strip here is the same component used on Today, deliberately: the
 * prototype had two different day-selector patterns, and unifying them means
 * the streak's visual language is reinforced every time a specific day is
 * opened rather than only on the Today root.
 *
 * Each card renders only if that domain has something for the day. An earlier
 * version always drew a cardio card, which claimed a session on days with none.
 */
export default function DayDetailsScreen() {
  const styles = useStyles();
  const t = useStrings();
  const words = t.graphs.day;

  const router = useRouter();
  const params = useLocalSearchParams<{ date: string }>();
  // A date from a link is checked before anything reads against it; one that
  // is not a real day opens today. See `isDateKey`.
  const [date, setDate] = useState<DateKey>(isDateKey(params.date) ? params.date : todayKey());

  const categories = useHourCategories();
  const hourEntries = useHourEntries(date);
  const fields = useNutritionFields();
  const meals = useMeals(date);
  const nutritionTotals = useNutritionTotals(date);
  const workout = useWorkout();
  const exercises = useExercises();
  const sessions = useCardioSessions().filter((session) => session.sessionDate === date);

  const measurements = useMeasurementOptions();
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const loggedExercises = workout.entries
    .map((entry) => ({
      entry,
      summary: summariseEntry(
        entry,
        measurementBasis(measurements, byId.get(entry.exerciseId)?.measurementKind ?? ""),
        t,
      ),
    }))
    .filter((row) => row.summary !== null);

  /*
    The weight in force on *this* day, not the latest one.

    A reading carries forward until it is replaced, so a day almost never has
    an entry of its own — record 82 today and the six days before you change
    it to 81 still read 82, because that is what you weighed. Looking
    backwards from a past day must never see a reading taken afterwards, or a
    page about last Tuesday changes because of this morning. `weightTrend`
    owns that rule; this screen only asks.
  */
  const weight = useWeightTrend(date);
  const weighedOnThisDay = weight.setOn === date;

  const totalHours = Object.values(hourEntries).reduce((sum, hours) => sum + hours, 0);
  const hasHours = Object.keys(hourEntries).length > 0;
  const hasNutrition = meals.length > 0;
  const isToday = date === todayKey();
  /*
    A weight carried forward is not something logged on this day, so it does
    not stop the day being empty — but stepping on the scales *is*.
  */
  const empty = !hasHours && !hasNutrition && sessions.length === 0 && !weighedOnThisDay
    && (!isToday || loggedExercises.length === 0);

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle={words.subtitle} title={words.title} />

      <DayStrip selected={date} onSelectDay={setDate} />

      {/*
        Before the rest, because it is a property of the day rather than
        something done in it — and because it is what a set of pull-ups on
        this day was scored against.
      */}
      {weight.current !== null ? (
        <>
          <SectionDivider
            label={words.body}
            icon={<ScalesIcon size={13} color={colors.textSecondary} />}
          />
          <Card>
            <View style={styles.weight}>
              <Text style={styles.weightValue}>{t.format.kg(weight.current)}</Text>
              <Text style={styles.weightNote}>
                {weighedOnThisDay
                  ? words.weighedToday
                  : words.stillInForce(t.dates.dayLabel(weight.setOn!))}
              </Text>
            </View>
          </Card>
        </>
      ) : null}

      {empty ? (
        <Card>
          <EmptyState
            title={words.empty}
            hint={isToday ? words.emptyToday : words.emptyPast}
          />
        </Card>
      ) : null}

      {hasHours ? (
        <>
        <SectionDivider
          label={words.hours}
          icon={<ClockIcon size={13} color={colors.textSecondary} />}
        />
        <Card>
          {/* The rule above already says "Hours"; this says how many. */}
          <CardLabel>{words.hoursLogged(totalHours)}</CardLabel>
          {categories.map((category) => {
            const hours = hourEntries[category.id];
            if (hours === undefined) return null;
            return (
              <Row
                key={category.id}
                label={category.name}
                value={words.hoursValue(hours)}
                icon={<View style={[styles.dot, { backgroundColor: category.color }]} />}
              />
            );
          })}
        </Card>
        </>
      ) : null}

      {hasNutrition ? (
        <>
        <SectionDivider
          label={words.nutrition}
          icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        />
        <Card>
          {fields.map((field) => {
            const value = nutritionTotals[field.id];
            if (value === undefined) return null;
            return (
              <Row
                key={field.id}
                label={field.name}
                value={`${t.format.count(value, 0)} ${field.unit}`}
              />
            );
          })}
          {meals.map((meal) => (
            <Row key={meal.id} label={meal.description} sub={words.meal} />
          ))}
        </Card>
        </>
      ) : null}

      {isToday && loggedExercises.length > 0 ? (
        <>
        <SectionDivider
          label={words.gym}
          icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        />
        <Card>
          <CardLabel>{workout.templateName ?? words.workout}</CardLabel>
          {loggedExercises.map(({ entry, summary }) => (
            <Row
              key={entry.exerciseId}
              label={byId.get(entry.exerciseId)?.name ?? words.exercise}
              sub={summary ?? undefined}
            />
          ))}
        </Card>
        </>
      ) : null}

      {sessions.length > 0 ? (
        <>
        <SectionDivider
          label={words.cardio}
          icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        />
        <Card>
          {sessions.map((session) => (
            <Row
              key={session.id}
              label={session.title ?? words.session}
              sub={t.format.duration(session.durationSeconds)}
              value={t.format.km(session.distanceM)}
            />
          ))}
        </Card>
        </>
      ) : null}

      <SectionDivider
        label={words.corrections}
        icon={<PencilSimpleIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={words.edit}
          sub={words.editSub}
          icon={<PencilSimpleIcon size={17} color={colors.accent} />}
          onPress={() => router.push({ pathname: '/today', params: { date } })}
        />
      </Card>

      <Text style={styles.hint}>{words.hint}</Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  /* The figure leads; the line under it says where the figure came from. */
  weight: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
  },
  weightValue: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  weightNote: { flex: 1, ...typography.caption, color: t.colors.textMuted },

  dot: { width: 8, height: 8, borderRadius: 4 },
  hint: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingTop: t.spacing.xs,
    lineHeight: 15,
  },
}));
