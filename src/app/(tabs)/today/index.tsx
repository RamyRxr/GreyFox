import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, ClockIcon, ForkKnifeIcon, SneakerMoveIcon } from 'phosphor-react-native';

import {
  AddButton, AddCell, Card, CardLabel, DayStrip, Grid, GridCell, HeroStreak, NameDialog,
  Screen, ScreenHeader, StackedBar, WeeklyRecap, type Segment,
} from '@/components';
import {
  useAddHourCategory, useArchiveHourCategory, useHourCategories, useHourEntries,
  useSetHourEntry,
} from '@/features/hours';
import {
  useAddNutritionField, useArchiveNutritionField, useNutritionEntries,
  useNutritionFields, useSetNutritionEntry,
} from '@/features/nutrition';
import { useWeek } from '@/features/days';
import { useGymActions, useWorkout, useWorkoutTemplates } from '@/features/gym';
import { useSettings, useStreak } from '@/features/settings';
import { parseNumber, todayKey } from '@/lib';
import { categoryColors, colors, radius, spacing, typography } from '@/theme';

/**
 * `today` — the app's home screen and its only real write surface.
 *
 * The order is deliberate: the streak opens the screen, then the week strip
 * places today in context, then the things you came here to type. The streak
 * used to be a badge in the header corner despite being the emotional core of
 * the app; the header badge is still there on the other tabs, but here it gets
 * the room it deserves.
 *
 * `today-edit` in the prototype is not a separate screen: it is this one with
 * `editing` flipped, which swaps each cell's colour dot for a remove button.
 */
export default function TodayScreen() {
  const router = useRouter();
  const date = todayKey();
  const settings = useSettings();

  const categories = useHourCategories();
  const hourEntries = useHourEntries(date);
  const setHourEntry = useSetHourEntry();
  const addCategory = useAddHourCategory();
  const archiveCategory = useArchiveHourCategory();

  const fields = useNutritionFields();
  const nutritionEntries = useNutritionEntries(date);
  const setNutritionEntry = useSetNutritionEntry();
  const addField = useAddNutritionField();
  const archiveField = useArchiveNutritionField();

  const workout = useWorkout();
  const templates = useWorkoutTemplates();
  const { startWorkoutFromTemplate } = useGymActions();
  const streak = useStreak();
  const week = useWeek(date, settings.startOfWeek);

  const [editingHours, setEditingHours] = useState(false);
  const [editingNutrition, setEditingNutrition] = useState(false);
  const [dialog, setDialog] = useState<'category' | 'field' | null>(null);
  const [recapDismissed, setRecapDismissed] = useState(false);

  const activeDays = week.filter((day) => day.state === 'completed').length;
  const loggedExercises = workout.entries.filter((entry) => entry.sets.length > 0).length;

  const hourSegments: Segment[] = categories.map((category) => ({
    id: category.id,
    label: category.name,
    value: hourEntries[category.id] ?? 0,
    color: category.color,
  }));
  const totalHours = hourSegments.reduce((sum, segment) => sum + segment.value, 0);

  const kcalField = fields.find((field) => field.unit === 'kcal');
  const kcal = kcalField ? nutritionEntries[kcalField.id] ?? 0 : 0;
  const kcalTarget = kcalField?.dailyTarget ?? null;

  return (
    <Screen>
      <ScreenHeader variant="root" kicker={formatToday(date)} title={greeting()} streak={streak} />

      <HeroStreak
        streak={streak}
        caption={
          streak === 0
            ? 'Log anything today to start a streak'
            : `${activeDays} of 7 days active this week`
        }
      />

      <DayStrip onSelectDay={(day) => router.push(`/home/day/${day}`)} />

      {!recapDismissed && streak > 0 ? (
        <WeeklyRecap
          title="A quick look back"
          stats={[
            { label: 'days active', value: `${activeDays}/7` },
            { label: 'hours logged', value: totalHours.toFixed(1) },
            { label: 'exercises', value: String(loggedExercises) },
          ]}
          onDismiss={() => setRecapDismissed(true)}
        />
      ) : null}

      <Card highlighted={editingHours}>
        <CardLabel
          icon={<ClockIcon size={14} color={colors.textMuted} />}
          action={<EditToggle editing={editingHours} onPress={() => setEditingHours((v) => !v)} />}
        >
          Hours · {totalHours.toFixed(1)} h
        </CardLabel>

        {/*
          The bar is for reading, the grid below is for writing. Four numbers in
          four boxes have to be read four times; the same four as proportions of
          one bar is a single glance.
        */}
        <View style={styles.barWrap}>
          <StackedBar
            segments={hourSegments}
            total={24}
            caption={`${(24 - totalHours).toFixed(1)} h unaccounted`}
          />
        </View>

        <Grid>
          {categories.map((category) => (
            <GridCell
              key={category.id}
              label={category.name}
              color={category.color}
              unit="h"
              editing={editingHours}
              onRemove={() => archiveCategory(category.id)}
              value={valueToText(hourEntries[category.id])}
              onChangeValue={(text) => setHourEntry(category.id, date, parseNumber(text))}
            />
          ))}
          <AddCell label="Add category" onPress={() => setDialog('category')} />
        </Grid>
      </Card>

      <Card highlighted={editingNutrition}>
        <CardLabel
          icon={<ForkKnifeIcon size={14} color={colors.textMuted} />}
          action={
            <EditToggle
              editing={editingNutrition}
              onPress={() => setEditingNutrition((v) => !v)}
            />
          }
        >
          Nutrition{kcalTarget ? ` · ${kcal} / ${kcalTarget} kcal` : ''}
        </CardLabel>

        {kcalTarget ? (
          <View style={styles.barWrap}>
            <StackedBar
              segments={[{ id: 'kcal', label: 'Eaten', value: kcal, color: colors.accent }]}
              total={kcalTarget}
              caption={
                kcal >= kcalTarget
                  ? 'target reached'
                  : `${Math.round(kcalTarget - kcal)} kcal left`
              }
            />
          </View>
        ) : null}

        <Grid>
          {fields.map((field) => (
            <GridCell
              key={field.id}
              label={field.name}
              unit={field.unit === 'kcal' ? undefined : field.unit}
              editing={editingNutrition}
              onRemove={() => archiveField(field.id)}
              value={valueToText(nutritionEntries[field.id])}
              onChangeValue={(text) => setNutritionEntry(field.id, date, parseNumber(text))}
            />
          ))}
          <AddCell label="Add field" onPress={() => setDialog('field')} />
        </Grid>
      </Card>

      <View style={styles.pair}>
        <SummaryCard
          icon={<BarbellIcon size={19} color={colors.accent} />}
          title="Gym"
          sub={
            workout.entries.length === 0
              ? 'Not started'
              : `${workout.templateName ?? 'Workout'} · ${loggedExercises}/${workout.entries.length}`
          }
          onPress={() => router.push('/today/workout')}
        />
        <SummaryCard
          icon={<SneakerMoveIcon size={19} color={colors.textSecondary} />}
          title="Cardio"
          sub="Not started"
          onPress={() => router.push('/today/record/new')}
        />
      </View>

      {/*
        Starting a template from here saves a trip into the workout screen just
        to press the same button.
      */}
      {workout.entries.length === 0 && templates.length > 0 ? (
        <Card>
          <CardLabel>Quick start</CardLabel>
          <View style={styles.quick}>
            {templates.map((template) => (
              <Pressable
                key={template.id}
                style={styles.quickButton}
                accessibilityRole="button"
                onPress={() => {
                  startWorkoutFromTemplate(template.id);
                  router.push('/today/workout');
                }}
              >
                <BarbellIcon size={14} color={colors.accent} />
                <Text style={styles.quickLabel}>Start {template.name}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      <AddButton label="Log a past day" onPress={() => router.push(`/today/backfill/${date}`)} />

      <NameDialog
        visible={dialog === 'category'}
        title="New hours category"
        label="Name"
        placeholder="Reading"
        onCancel={() => setDialog(null)}
        onSubmit={(name) => {
          // Colours cycle by position so a new category never matches its neighbour.
          addCategory(name, categoryColors[categories.length % categoryColors.length]);
          setDialog(null);
        }}
      />
      <NameDialog
        visible={dialog === 'field'}
        title="New nutrition field"
        label="Name"
        placeholder="Fibre"
        secondLabel="Unit"
        secondPlaceholder="g"
        onCancel={() => setDialog(null)}
        onSubmit={(name, unit) => {
          addField(name, unit || 'g');
          setDialog(null);
        }}
      />
    </Screen>
  );
}

/** Numbers render as text for the input; absent stays empty, not "0". */
function valueToText(value: number | undefined): string {
  return value === undefined ? '' : String(value);
}

function EditToggle({ editing, onPress }: { editing: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button">
      <Text style={styles.link}>{editing ? 'Done' : 'Edit'}</Text>
    </Pressable>
  );
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatToday(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

interface SummaryProps {
  icon: React.ReactNode;
  title: string;
  sub: string;
  onPress: () => void;
}

function SummaryCard({ icon, title, sub, onPress }: SummaryProps) {
  return (
    <Pressable style={styles.summary} onPress={onPress} accessibilityRole="button">
      {icon}
      <Text style={styles.summaryTitle}>{title}</Text>
      <Text style={styles.summarySub} numberOfLines={1}>{sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { ...typography.label, color: colors.accent },
  barWrap: { paddingHorizontal: 12, paddingBottom: spacing.md, paddingTop: 2 },
  pair: { flexDirection: 'row', gap: spacing.sm },
  summary: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    paddingVertical: 9,
    paddingHorizontal: 12,
    gap: 2,
  },
  summaryTitle: { fontSize: 13.5, fontWeight: '500', color: colors.text, marginTop: 4 },
  summarySub: { ...typography.caption, color: colors.textMuted },
  quick: { paddingHorizontal: 12, paddingBottom: 12, gap: 6 },
  quickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  quickLabel: { ...typography.row, color: colors.accent, fontWeight: '500' },
});
