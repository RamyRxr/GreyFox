import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, ClockIcon, ForkKnifeIcon, SneakerMoveIcon } from 'phosphor-react-native';

import {
  AddCell, Card, CardLabel, DayStrip, Grid, GridCell, HeroStreak, NameDialog,
  Screen, ScreenHeader, StackedBar, TodoCard, type Segment,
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
import { useAddTodo, useRemoveTodo, useTodos, useToggleTodo } from '@/features/todos';
import { isEntryComplete, useGymActions, useWorkout, useWorkoutTemplates } from '@/features/gym';
import { useSettings, useStreak } from '@/features/settings';
import { formatFullDate, parseNumber, todayKey } from '@/lib';
import { categoryColors, colors, radius, spacing, typography } from '@/theme';
import type { DateKey } from '@/types';

/**
 * `today` — the app's write surface, for any day.
 *
 * It is no longer pinned to the current date: the stepper and the week strip
 * move it to any day, past or future, so a missed day can be filled in and a
 * coming day can be prepared. That makes the separate backfill screen
 * unnecessary — one write surface, any date.
 *
 * The streak is unaffected by that freedom. It walks backwards from the real
 * today, so an entry written against a future date simply is not reached until
 * that day arrives.
 */
export default function TodayScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const settings = useSettings();

  const [date, setDate] = useState<DateKey>(params.date ?? todayKey());

  // Arriving from another tab with a date carries that date in.
  useEffect(() => {
    if (params.date) setDate(params.date);
  }, [params.date]);

  const isToday = date === todayKey();
  const isFuture = date > todayKey();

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

  const todos = useTodos(date);
  const addTodo = useAddTodo();
  const toggleTodo = useToggleTodo();
  const removeTodo = useRemoveTodo();

  const workout = useWorkout();
  const templates = useWorkoutTemplates();
  const { startWorkoutFromTemplate } = useGymActions();
  const streak = useStreak();
  const week = useWeek(date, settings.startOfWeek);

  const [editingHours, setEditingHours] = useState(false);
  const [editingNutrition, setEditingNutrition] = useState(false);
  const [dialog, setDialog] = useState<'category' | 'field' | null>(null);

  const activeDays = week.filter((day) => day.state === 'completed').length;
  const doneExercises = workout.entries.filter(isEntryComplete).length;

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
      <ScreenHeader
        variant="root"
        subtitle={isToday ? 'Today' : isFuture ? 'Planning ahead' : 'Catching up'}
        title={isToday ? greeting() : formatFullDate(date).split(',')[0]}
        streak={streak}
      />

      <DayStrip selected={date} onSelectDay={setDate} allowFuture />

      {/*
        The task list comes first because it answers a different question from
        the rest of the screen: the grids below record what happened, this says
        what is meant to. Reading it first and logging against it afterwards is
        the order the day actually runs in.
      */}
      <TodoCard
        todos={todos}
        onAdd={(text) => addTodo(date, text)}
        onToggle={(id) => toggleTodo(date, id)}
        onRemove={(id) => removeTodo(date, id)}
      />

      {isToday ? (
        <HeroStreak
          streak={streak}
          caption={
            streak === 0
              ? 'Log anything today to start a streak'
              : `${activeDays} of 7 days active this week`
          }
        />
      ) : (
        <View style={styles.contextNote}>
          <Text style={styles.contextText}>
            {isFuture
              ? 'Planning ahead. Entries here stay put, and the streak picks them up when the day arrives.'
              : 'Filling in a past day. Clearing a field removes the entry rather than storing a zero.'}
          </Text>
        </View>
      )}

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
        {totalHours > 0 ? (
          <View style={styles.barWrap}>
            <StackedBar
              segments={hourSegments}
              total={24}
              caption={`${(24 - totalHours).toFixed(1)} h unaccounted`}
            />
          </View>
        ) : null}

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

        {kcalTarget && kcal > 0 ? (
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

      {/*
        Sessions are only meaningful on the day they happen, so the gym and
        cardio cards hide on any other date rather than pretending a past
        Tuesday's workout can be edited from here.
      */}
      {isToday ? (
        <>
          <View style={styles.pair}>
            <SummaryCard
              icon={<BarbellIcon size={19} color={colors.accent} />}
              title="Gym"
              sub={
                workout.entries.length === 0
                  ? 'Not started'
                  : `${workout.templateName ?? 'Workout'} · ${doneExercises}/${workout.entries.length}`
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
        </>
      ) : null}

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
  contextNote: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  contextText: { ...typography.caption, color: colors.textMuted, lineHeight: 16 },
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
