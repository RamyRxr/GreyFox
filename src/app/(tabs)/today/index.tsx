import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, ClockIcon, ForkKnifeIcon, ListChecksIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  ActivityRings, AddCell, AddCategoryDialog, AddFieldDialog, Card, CardLabel, DayStrip,
  Grid, GridCell,
  HeroStreak, MealsSheet, NUTRITION_UNITS, PanelCard, Screen, ScreenHeader,
  SectionDivider, StackedBar,
  TodoCard, type ActivityRing, type Segment,
} from '@/components';
import {
  useAddHourCategory, useArchiveHourCategory, useHourCategories, useHourEntries,
  useSetHourEntry, useUpdateHourCategory,
} from '@/features/hours';
import {
  useAddNutritionField, useArchiveNutritionField, useFoods, useMealActions, useMeals,
  useFoodActions, useNutritionFields, useNutritionTotals, useSavedMealActions,
  useSavedMeals, useUpdateNutritionField,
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
import type { DateKey, NutritionField } from '@/types';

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
  const { addFood } = useFoodActions();
  const savedMeals = useSavedMeals();
  const { addSavedMeal } = useSavedMealActions();
  const addField = useAddNutritionField();
  const updateField = useUpdateNutritionField();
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

  /**
   * True while the last thing typed into this category's target did not fit.
   *
   * The write is refused when the day's targets would exceed 24 hours, which
   * used to happen in silence: the draft kept the number, so edit mode showed
   * it, while the store kept the old one, so reading mode showed *that*. The
   * same figure disagreed with itself depending on which mode you were in,
   * with nothing to say why.
   */
  const [rejectedTargets, setRejectedTargets] = useState<Record<string, boolean>>({});

  const editTarget = (categoryId: string, text: string) => {
    setTargetDrafts((current) => ({ ...current, [categoryId]: text }));
    const hours = parseNumber(text);
    const fits = fitsInDay(categories, { id: categoryId, hours });
    setRejectedTargets((current) => ({ ...current, [categoryId]: !fits }));
    if (!fits) return;
    updateCategory(categoryId, { targetHoursPerDay: hours });
  };

  /*
    Drafts and their warnings are dropped whenever edit mode closes.

    A draft outranks the stored value when the cell renders, so one that
    outlived its session went on displaying a number the store never accepted
    — and Discard could not clear it, because it only knows about the store.
  */
  const closeHoursEdit = (finish: () => void) => {
    setTargetDrafts({});
    setRejectedTargets({});
    finish();
  };


  /*
    Nutrition targets, while edit mode is open.

    Kept as text for the same reason hours are: a half-typed number is not a
    number, and "1." has to survive a render on its way to "1.5". There is no
    budget to check against here — grams in a day have no ceiling the way the
    24 hours in one do — so the write is unconditional.
  */
  const [fieldTargetDrafts, setFieldTargetDrafts] = useState<Record<string, string>>({});

  const editFieldTarget = (fieldId: string, text: string) => {
    setFieldTargetDrafts((current) => ({ ...current, [fieldId]: text }));
    updateField(fieldId, { dailyTarget: parseNumber(text) });
  };

  /*
    Drafts are dropped whenever edit mode closes, either way out.

    They take priority over the stored value when the cell renders, so a draft
    that outlived its session kept displaying a number the store no longer
    held — Discard reverted the target correctly and the cell went on showing
    the discarded one, for the rest of the session and from every other screen
    that changed it.
  */
  const closeNutritionEdit = (finish: () => void) => {
    setFieldTargetDrafts({});
    finish();
  };

  /**
   * Steps a field through the unit list, one tap at a time.
   *
   * A four-item list does not need a picker, and a cell a third of the screen
   * wide has nowhere to put one. Tapping cycles kcal → g → mg → L → kcal.
   */
  const cycleFieldUnit = (fieldId: string, current: string) => {
    const index = NUTRITION_UNITS.indexOf(current as (typeof NUTRITION_UNITS)[number]);
    const next = NUTRITION_UNITS[(index + 1) % NUTRITION_UNITS.length];
    updateField(fieldId, { unit: next });
  };

  /*
    Nutrition is measured in several units at once, and grams added to litres
    is not a number. So the panel draws one bar per unit rather than one bar
    for the panel.

    Every unit but kcal gets a *proportional* bar: the day's total for that
    unit, split into each field's share of it. Passing no `total` to StackedBar
    is what makes it proportional — the segments fill the track between them.

    Only units with two or more fields qualify. One field's share of itself is
    always the whole bar, which is a full-width block saying nothing the cell
    above it did not already say.
  */
  /*
    One ring per value that has a target, in the order the fields are in.

    A value with no goal has no fraction to draw, so it has no ring — it still
    reads on its cell, where the number is the whole answer.
  */
  /*
    One ring per category that has a daily target.

    Same reasoning as nutrition: these are several independent races, not
    slices of one whole. Five hours of Dev is not a portion of eight hours of
    Sleep — each has its own finish line, and the stacked bar below answers
    the different question of where the 24 went.

    A category with no target is left out rather than drawn as a ring with
    nothing to reach; an unfinishable race is not progress.
  */
  const hourRings: ActivityRing[] = categories
    .filter((category) => (category.targetHoursPerDay ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      label: category.name,
      color: category.color,
      current: hourEntries[category.id] ?? 0,
      target: category.targetHoursPerDay as number,
      unit: 'h',
    }));

  const nutritionRings: ActivityRing[] = fields
    .filter((field) => (field.dailyTarget ?? 0) > 0)
    .map((field) => ({
      id: field.id,
      label: field.name,
      color: field.color,
      current: nutritionTotals[field.id] ?? 0,
      target: field.dailyTarget as number,
      unit: field.unit,
    }));

  const unitBars = useMemo(() => {
    const groups = new Map<string, NutritionField[]>();
    for (const field of fields) {
      if (field.unit === 'kcal') continue;
      const group = groups.get(field.unit);
      if (group) group.push(field);
      else groups.set(field.unit, [field]);
    }

    return [...groups.entries()]
      .filter(([, group]) => group.length > 1)
      .map(([unit, group]) => {
        const segments: Segment[] = group.map((field) => ({
          id: field.id,
          label: field.name,
          value: nutritionTotals[field.id] ?? 0,
          color: field.color,
        }));
        const total = segments.reduce((sum, segment) => sum + segment.value, 0);
        return { unit, segments, total };
      })
      // Nothing eaten in that unit yet means an empty track and a "0 g" caption.
      .filter((bar) => bar.total > 0);
  }, [fields, nutritionTotals]);

  return (
    <>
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
      <SectionDivider
        label="Plan"
        icon={<ListChecksIcon size={13} color={colors.textSecondary} />}
      />

      <TodoCard
        todos={todos}
        onAdd={(text) => addTodo(date, text)}
        onToggle={(id) => toggleTodo(date, id)}
        onRemove={(id) => removeTodo(date, id)}
      />

      <SectionDivider
        label="Hours"
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={`${totalHours.toFixed(1)} h`}
        caption="Give the day a shape by setting a target for what matters."
      />

      {/*
        No title on the panel — the rule above is the title, and the running
        total that used to be its subtitle now sits in the rule's own value
        slot, which is what that slot is for.
      */}
      <PanelCard
        editing={hoursEdit.editing}
        dimmed={nutritionEdit.editing}
        onToggleEdit={() => closeHoursEdit(hoursEdit.toggle)}
        onDiscard={() => closeHoursEdit(hoursEdit.discard)}
        onSettings={() => router.push('/(tabs)/settings/home')}
      >
        {/*
          Rings first, then the bar, then the grid — the same order Nutrition
          reads in, so the two panels are scanned the same way.

          The rings answer "am I hitting my targets", one race per category
          that has one. The bar answers "where did the day go", which is a
          different question about the same numbers: it divides one whole
          rather than racing several independent goals.
        */}
        {hourRings.length > 0 ? (
          <>
            <Text style={styles.ringsTitle}>Your progress in each category</Text>
            <ActivityRings rings={hourRings} />
          </>
        ) : null}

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
          {categories.map((category) => (
            <GridCell
              key={category.id}
              label={category.name}
              color={category.color}
              unit="h"
              editing={hoursEdit.editing}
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
              targetRejected={rejectedTargets[category.id]}
              onChangeLabel={(text) => updateCategory(category.id, { name: text })}
            />
          ))}
          {hoursEdit.editing ? (
            <AddCell label="Add category" onPress={() => setDialog('category')} />
          ) : null}
        </Grid>
      </PanelCard>

      <SectionDivider
        label="Nutrition"
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        caption="Set a target for each value and the day tells you where it stands."
        value={
          meals.length === 0
            ? undefined
            : `${meals.length} meal${meals.length === 1 ? '' : 's'}`
        }
      />

      {/* No title, for the same reason as Hours above. */}
      <PanelCard
        editing={nutritionEdit.editing}
        dimmed={hoursEdit.editing}
        onToggleEdit={() => closeNutritionEdit(nutritionEdit.toggle)}
        onDiscard={() => closeNutritionEdit(nutritionEdit.discard)}
        onSettings={() => router.push('/(tabs)/settings/nutrition')}
      >
        {/*
          A ring per goal, not a bar.

          The bar could only ever describe one thing — kcal against its target
          — and nutrition is several goals at once. They are not parts of a
          whole either: 40 g of protein is not a slice of 2,400 kcal, so a bar
          divided between them was the wrong shape for the data. Rings are
          several independent races, each to its own finish.
        */}
        {nutritionRings.length > 0 ? (
          <Text style={styles.ringsTitle}>Your progress in each value</Text>
        ) : null}
        <ActivityRings rings={nutritionRings} />

        {unitBars.map((bar) => (
          <View key={bar.unit} style={styles.barWrap}>
            <StackedBar
              segments={bar.segments}
              caption={`${Math.round(bar.total)} ${bar.unit} tracked`}
            />
          </View>
        ))}

        {/*
          These totals are the sum of the day's meals, so the cells open the
          meal list rather than accepting a number that would have nothing
          behind it. The target still shows beside the total — reading "40 of
          160" is the whole point of having set one.
        */}
        <Grid editing={nutritionEdit.editing} wide>
          {fields.map((field) => (
            <GridCell
              key={field.id}
              label={field.name}
              color={field.color}
              // Kcal reads as a bare "1200 / 2500": the unit is already the
              // field's name, and repeating it says nothing twice.
              unit={field.unit === 'kcal' ? undefined : field.unit}
              editing={nutritionEdit.editing}
              onRemove={() => archiveField(field.id)}
              onChangeLabel={(text) => updateField(field.id, { name: text })}
              targetText={
                fieldTargetDrafts[field.id] ??
                (field.dailyTarget === null ? '' : String(field.dailyTarget))
              }
              onChangeTarget={(text) => editFieldTarget(field.id, text)}
              onCycleUnit={() => cycleFieldUnit(field.id, field.unit)}
              wide
              readOnly
              onPress={() => setMealsOpen(true)}
              target={field.dailyTarget}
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
          <SectionDivider
            label="Training"
            icon={<BarbellIcon size={13} color={colors.textSecondary} />}
          />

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

    </Screen>

    {/*
      The modals live outside Screen, not inside it.

      Screen's ScrollView sets `removeClippedSubviews`, which detaches
      offscreen children — and these sat at the very bottom of a long page, so
      the moment the list scrolled they were clipped away and the native Modal
      went with them. The sheet was still "open"; it simply had no view left,
      until scrolling back to the top reattached it. A modal is not scrollable
      content and has no business being a child of a scroll view.
    */}
    <MealsSheet
      visible={mealsOpen}
      date={date}
      fields={fields}
      meals={meals}
      foods={foods}
      savedMeals={savedMeals}
      onClose={() => setMealsOpen(false)}
      onAdd={(name, description, values, items) =>
        addMeal(date, name, description, values, items)
      }
      onUpdate={(id, name, description, values, items) =>
        updateMeal(date, id, name, description, values, items)
      }
      onRemove={(id) => removeMeal(date, id)}
      onSaveRecipe={addSavedMeal}
      onAddFood={(name, per100g, imageUri, note) => addFood(name, per100g, imageUri, note)}
      onAddField={addField}
    />

    <AddCategoryDialog
      visible={dialog === 'category'}
      onCancel={() => setDialog(null)}
      onSubmit={(name, color, targetHours) => {
        addCategory(name, color, targetHours);
        setDialog(null);
      }}
    />
    <AddFieldDialog
      visible={dialog === 'field'}
      onCancel={() => setDialog(null)}
      onSubmit={(name, unit, color, dailyTarget) => {
        addField(name, unit, color, dailyTarget);
        setDialog(null);
      }}
    />
    </>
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
  /* Names what the rings are, since they no longer carry a legend. */
  ringsTitle: {
    ...typography.caption,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.textMuted,
    textAlign: "center",
    paddingTop: spacing.md,
  },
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
