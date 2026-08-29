import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, ForkKnifeIcon, SneakerMoveIcon } from 'phosphor-react-native';

import {
  AddCell, AddCategoryDialog, Card, CardLabel, DayStrip, Grid, GridCell, HeroStreak, MealsSheet,
  NameDialog, PanelCard, Screen, ScreenHeader, StackedBar, TodoCard, type Segment,
} from '@/components';
import {
  useAddHourCategory, useArchiveHourCategory, useHourCategories, useHourEntries,
  useSetHourEntry, useUpdateHourCategory, useReorderHourCategories,
} from '@/features/hours';
import {
  useAddNutritionField, useArchiveNutritionField, useFoods, useMealActions, useMeals,
  useNutritionFields, useNutritionTotals, useSavedMealActions, useSavedMeals,
} from '@/features/nutrition';
import { useEditSession } from '@/features/editing';
import { usePinFirst } from '@/features/pins';
import { useWeek } from '@/features/days';
import { useAddTodo, useRemoveTodo, useTodos, useToggleTodo } from '@/features/todos';
import { isEntryComplete, useGymActions, useWorkout, useWorkoutTemplates } from '@/features/gym';
import { useSettings, useStreak } from '@/features/settings';
import { useAppData } from '@/stores/app-data';
import {
  HOURS_IN_DAY, fitsInDay, formatFullDate, freeTargetHours, parseNumber, todayKey,
} from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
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
  const updateCategory = useUpdateHourCategory();

  const fields = useNutritionFields();
  const nutritionTotals = useNutritionTotals(date);
  const meals = useMeals(date);
  const { addMeal, updateMeal, removeMeal } = useMealActions();
  const foods = useFoods();
  const savedMeals = useSavedMeals();
  const { addSavedMeal } = useSavedMealActions();
  const addField = useAddNutritionField();
  const archiveField = useArchiveNutritionField();

  const todos = useTodos(date);
  const addTodo = useAddTodo();
  const toggleTodo = useToggleTodo();
  const removeTodo = useRemoveTodo();

  const workout = useWorkout();
  // Pinned templates lead the quick-start row, so the day you actually train
  // is the first button rather than the third.
  const templates = usePinFirst('template', useWorkoutTemplates());
  const { startWorkoutFromTemplate } = useGymActions();
  const streak = useStreak();
  const week = useWeek(date, settings.startOfWeek);

  /*
    Edit mode is a session, not a boolean. Both panels write straight through,
    so Discard needs something to restore to — the snapshot is taken when the
    session opens and dropped when it closes.
  */
  const restoreHours = useAppData((state) => state.restoreHoursSnapshot);
  const restoreNutrition = useAppData((state) => state.restoreNutritionSnapshot);

  const hoursEdit = useEditSession(
    () => {
      const state = useAppData.getState();
      return { categories: state.hourCategories, entries: state.hourEntries };
    },
    restoreHours,
  );

  const nutritionEdit = useEditSession(
    () => useAppData.getState().nutritionFields,
    restoreNutrition,
  );
  const [dialog, setDialog] = useState<'category' | 'field' | null>(null);
  const [mealsOpen, setMealsOpen] = useState(false);

  // Reordering state for hours categories
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [reorderingCategories, setReorderingCategories] = useState<string[]>(
    categories.map((c) => c.id)
  );
  const reorder = useReorderHourCategories();

  // Update reordering categories when categories change and not dragging
  useEffect(() => {
    if (!draggingId) {
      setReorderingCategories(categories.map((c) => c.id));
    }
  }, [categories, draggingId]);

  const handleCategoryDragStart = (categoryId: string) => {
    setDraggingId(categoryId);
  };

  const handleCategoryDragEnd = () => {
    if (draggingId && reorder) {
      reorder(reorderingCategories);
    }
    setDraggingId(null);
  };

  // Sort categories based on reorderingCategories
  const sortedCategories = [...categories].sort((a, b) => {
    const aIndex = reorderingCategories.indexOf(a.id);
    const bIndex = reorderingCategories.indexOf(b.id);
    return aIndex - bIndex;
  });

  const activeDays = week.filter((day) => day.state === 'completed').length;
  const doneExercises = workout.entries.filter(isEntryComplete).length;

  const hourSegments: Segment[] = categories.map((category) => ({
    id: category.id,
    label: category.name,
    value: hourEntries[category.id] ?? 0,
    color: category.color,
  }));
  const totalHours = hourSegments.reduce((sum, segment) => sum + segment.value, 0);

  /*
    Targets, while edit mode is open.

    Written straight through like every other value on this screen, but guarded
    first: targets adding up to more than a day cannot be met, and a bar built
    on them can never fill. A rejected keystroke leaves the field text alone so
    the number can still be corrected rather than snapping back.
  */
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({});

  const targetSegments: Segment[] = categories
    .filter((category) => (category.targetHoursPerDay ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      label: category.name,
      value: category.targetHoursPerDay ?? 0,
      color: category.color,
    }));
  const freeHours = freeTargetHours(categories);

  const editTarget = (categoryId: string, text: string) => {
    setTargetDrafts((current) => ({ ...current, [categoryId]: text }));
    const hours = parseNumber(text);
    if (!fitsInDay(categories, { id: categoryId, hours })) return;
    updateCategory(categoryId, { targetHoursPerDay: hours });
  };


  const kcalField = fields.find((field) => field.unit === 'kcal');
  const kcal = kcalField ? nutritionTotals[kcalField.id] ?? 0 : 0;
  const kcalTarget = kcalField?.dailyTarget ?? null;

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        subtitle={isToday ? 'Today' : isFuture ? 'Planning ahead' : 'Catching up'}
        title={isToday ? greeting() : formatFullDate(date).split(',')[0]}
        streak={streak}
      />

      <HeroStreak
        streak={streak}
        caption={
          streak === 0
            ? 'Log anything today to start a streak'
            : `${activeDays} of 7 days active this week`
        }
      />

      <DayStrip selected={date} onSelectDay={setDate} allowFuture />

      {!isToday ? (
        <View style={styles.contextNote}>
          <Text style={styles.contextText}>
            {isFuture
              ? 'Planning ahead. Entries here stay put, and the streak picks them up when the day arrives.'
              : 'Filling in a past day. Clearing a field removes the entry rather than storing a zero.'}
          </Text>
        </View>
      ) : null}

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

      <PanelCard
        title="Hours"
        subtitle={`${totalHours.toFixed(1)} h of 24 accounted for`}
        editing={hoursEdit.editing}
        dimmed={nutritionEdit.editing}
        onToggleEdit={hoursEdit.toggle}
        onDiscard={hoursEdit.discard}
        onSettings={() => router.push('/(tabs)/settings/home')}
      >
        {/*
          The bar is for reading, the grid below is for writing. Several numbers
          in several boxes have to be read one at a time; the same numbers as
          proportions of one bar is a single glance.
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


        {/*
          The day's targets, shown only while editing them. Out of edit mode it
          would be a second bar saying something the first does not, above a
          grid that already carries every target beside its value.
        */}
        {hoursEdit.editing ? (
          <View style={styles.barWrap}>
            <StackedBar
              segments={targetSegments}
              total={HOURS_IN_DAY}
              caption={`${freeHours.toFixed(1)} h of ${HOURS_IN_DAY} still free to aim at`}
            />
          </View>
        ) : null}

        <Grid editing={hoursEdit.editing}>
          {sortedCategories.map((category) => (
            <GridCell
              key={category.id}
              label={category.name}
              color={category.color}
              unit="h"
              editing={hoursEdit.editing}
              isDragging={draggingId === category.id}
              onDragStart={() => handleCategoryDragStart(category.id)}
              onDragEnd={handleCategoryDragEnd}
              onRemove={() => archiveCategory(category.id)}
              value={valueToText(hourEntries[category.id])}
              onChangeValue={(text) => {
                const num = parseInputNumber(text);
                if (num !== null || text === '') setHourEntry(category.id, date, num);
              }}
              target={category.targetHoursPerDay}
              targetText={
                targetDrafts[category.id] ??
                (category.targetHoursPerDay === null
                  ? ''
                  : String(category.targetHoursPerDay))
              }
              onChangeTarget={(text) => editTarget(category.id, text)}
            />
          ))}
          {hoursEdit.editing ? (
            <AddCell label="Add category" onPress={() => setDialog('category')} />
          ) : null}
        </Grid>
      </PanelCard>

      <PanelCard
        title="Nutrition"
        subtitle={
          meals.length === 0
            ? 'No meals logged yet'
            : `${meals.length} meal${meals.length === 1 ? '' : 's'}${kcalTarget ? ` · ${Math.round(kcal)} / ${kcalTarget} kcal` : ''}`
        }
        editing={nutritionEdit.editing}
        dimmed={hoursEdit.editing}
        onToggleEdit={nutritionEdit.toggle}
        onDiscard={nutritionEdit.discard}
      >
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

        {/*
          These totals are the sum of the day's meals, so the cells open the
          meal list rather than accepting a number that would have nothing
          behind it.
        */}
        <Grid editing={nutritionEdit.editing}>
          {fields.map((field) => (
            <GridCell
              key={field.id}
              label={field.name}
              unit={field.unit === 'kcal' ? undefined : field.unit}
              editing={nutritionEdit.editing}
              onRemove={() => archiveField(field.id)}
              readOnly
              onPress={() => setMealsOpen(true)}
              value={
                nutritionTotals[field.id] === undefined
                  ? ''
                  : String(Math.round(nutritionTotals[field.id]))
              }
            />
          ))}
          {nutritionEdit.editing ? (
            <AddCell label="Add field" onPress={() => setDialog('field')} />
          ) : null}
        </Grid>

        <Pressable
          style={styles.mealsButton}
          onPress={() => setMealsOpen(true)}
          accessibilityRole="button"
        >
          <ForkKnifeIcon size={14} color={colors.accent} />
          <Text style={styles.mealsLabel}>
            {meals.length === 0 ? 'Add a meal' : `Meals · ${meals.length}`}
          </Text>
        </Pressable>
      </PanelCard>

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

      <MealsSheet
        visible={mealsOpen}
        date={date}
        fields={fields}
        meals={meals}
        foods={foods}
        savedMeals={savedMeals}
        onClose={() => setMealsOpen(false)}
        onAdd={(description, values, items) => addMeal(date, description, values, items)}
        onUpdate={(id, description, values, items) =>
          updateMeal(date, id, description, values, items)
        }
        onRemove={(id) => removeMeal(date, id)}
        onSaveRecipe={addSavedMeal}
      />

      <AddCategoryDialog
        visible={dialog === 'category'}
        onCancel={() => setDialog(null)}
        onSubmit={(name, color, targetHours) => {
          addCategory(name, color, targetHours);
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

function parseInputNumber(text: string): number | null {
  const cleaned = text.replace(',', '.').trim();
  if (cleaned === '') return null;
  // Don't parse incomplete decimals like "5." - return null so the input keeps the text
  if (cleaned.endsWith('.')) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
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
  mealsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 11,
    marginBottom: 11,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  mealsLabel: { ...typography.label, color: colors.accent, fontWeight: '500' },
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
