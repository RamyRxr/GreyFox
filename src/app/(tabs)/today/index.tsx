import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ClockIcon, ForkKnifeIcon, ListChecksIcon, ScalesIcon,
  SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  AddCell, AddCategoryDialog, AddFieldDialog, BodyWeightCard, DayStrip,
  Grid, GridCell,
  HeroStreak, MealsSheet, PanelCard, PanelDivider, PressableScale, ProgressBars,
  Screen, ScreenHeader,
  SectionDivider, StackedBar,
  TodoCard, UnitPicker, type ActivityRing, type Segment,
} from '@/components';
import {
  useAddHourCategory, useArchiveHourCategory, useHourCategories, useHourEntries,
  useReadHoursSnapshot, useRestoreHoursSnapshot, useSetHourEntry, useUpdateHourCategory,
} from '@/features/hours';
import {
  useAddNutritionField, useFoods, useMealActions, useMeals,
  useFoodActions, useNutritionFields, useNutritionTotals,
  useReadNutritionSnapshot,
  useRestoreNutritionSnapshot, useSavedMealActions, useSetNutritionFieldOnToday,
  useSavedMeals, useUpdateNutritionField,
} from '@/features/nutrition';
import { useBodyWeight, useSetBodyWeight, useWeightOn } from '@/features/body';
import { useEditSession } from '@/features/editing';
import { useWeek } from '@/features/days';
import {
  useAddTodo, useMoveTodo, useRemoveTodo, useTodos, useToggleTodo,
} from '@/features/todos';
import { isEntryComplete, useWorkout } from '@/features/gym';
import { useSettings, useStreak, useUpdateSettings } from '@/features/settings';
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

  const bodyWeight = useBodyWeight(date);
  const weightInForce = useWeightOn(date);
  const setBodyWeight = useSetBodyWeight();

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
  const setFieldOnToday = useSetNutritionFieldOnToday();

  const todos = useTodos(date);
  const addTodo = useAddTodo();
  const toggleTodo = useToggleTodo();
  const removeTodo = useRemoveTodo();
  const moveTodo = useMoveTodo();
  const updateSettings = useUpdateSettings();

  const workout = useWorkout();
  const streak = useStreak();
  const week = useWeek(date, settings.startOfWeek);

  /*
    Edit mode is a session, not a boolean. Both panels write straight through,
    so Discard needs something to restore to — the snapshot is taken when the
    session opens and dropped when it closes.
  */
  const readHoursSnapshot = useReadHoursSnapshot();
  const restoreHours = useRestoreHoursSnapshot();
  const readNutritionSnapshot = useReadNutritionSnapshot();
  const restoreNutrition = useRestoreNutritionSnapshot();

  const hoursEdit = useEditSession(readHoursSnapshot, restoreHours);
  const nutritionEdit = useEditSession(readNutritionSnapshot, restoreNutrition);
  const [dialog, setDialog] = useState<'category' | 'field' | null>(null);
  const [mealsOpen, setMealsOpen] = useState(false);
  /*
    Which field's unit is being chosen, or null.

    The whole field rather than its id: the picker names what it is about in
    its subtitle, and looking that back up from an id on every render is work
    to arrive at something we already had in hand when the chip was tapped.
  */
  const [unitPicker, setUnitPicker] = useState<NutritionField | null>(null);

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

  /*
    What the panel shows, and what it shows while it is being edited.

    A value can be switched off without being archived — see `showOnToday`. So
    the panel reads the ones that are on, and edit mode brings the rest back at
    low opacity to be switched on again. Everything here follows that same
    list: a ring for a value whose cell is hidden would be a goal for something
    the screen is not reporting.
  */
  const shownFields = fields.filter((field) => field.showOnToday);
  const gridFields = nutritionEdit.editing ? fields : shownFields;

  const nutritionRings: ActivityRing[] = shownFields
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
    for (const field of shownFields) {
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
  }, [shownFields, nutritionTotals]);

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
        caption={
          settings.todoMode === 'matrix'
            ? 'Sort the day by what is urgent and what actually matters.'
            : 'Give the day a direction by writing down what you mean to do.'
        }
      />

      <TodoCard
        todos={todos}
        mode={settings.todoMode}
        onModeChange={(mode) => updateSettings({ todoMode: mode })}
        onAdd={(text, quadrant) => addTodo(date, text, quadrant)}
        onToggle={toggleTodo}
        onRemove={removeTodo}
        onMove={(id, direction) => moveTodo(date, id, direction)}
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
          One chart, not three swiped between.

          It was a deck: rings, then these bars, then a pie of the day. The two
          round ones were the better looking and the worse at the only question
          this panel asks — which am I furthest behind on — because concentric
          arcs have different circumferences, so two at the same fraction look
          nothing alike. Every bar here starts in the same place and is the
          same length.
        */}
        <ProgressBars
          rings={hourRings}
          title="Your progress in each category"
          empty="Add a category with a daily target and its progress shows here."
        />

        {/*
          The bar is for reading, the grid below is for writing. Several numbers
          in several boxes have to be read one at a time; the same numbers as
          proportions of one bar is a single glance.
        */}
        {/*
          Always, not only when there is a second chart under it.

          It reads as the break between what this panel *shows* and what it
          takes — the charts above, the grid you type into below — and that
          division is there whether or not today has anything in it. It was
          conditional in both panels, which meant the two sections were laid
          out differently depending on the day's data.
        */}
        <PanelDivider />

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
                const num = parseNumber(text);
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
          One bar per goal — the same chart Hours draws, for the same reason.

          Note what this is *not*: a single bar divided between the values. 40 g
          of protein is not a slice of 2,400 kcal, so there is no whole here to
          divide. These are several independent races, drawn one under another
          so they can be compared, each to its own finish line.

          The stacked bars further down are the other thing, and only appear
          where a whole genuinely exists — several values sharing one unit.
        */}
        <ProgressBars
          rings={nutritionRings}
          title="Your progress in each value"
          empty="Add a value with a daily target and its progress shows here."
        />

        {/* Always, and in the same place as Hours. See the note there. */}
        <PanelDivider />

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
          {gridFields.map((field) => (
            <GridCell
              key={field.id}
              label={field.name}
              color={field.color}
              // Kcal reads as a bare "1200 / 2500": the unit is already the
              // field's name, and repeating it says nothing twice.
              unit={field.unit === 'kcal' ? undefined : field.unit}
              editing={nutritionEdit.editing}
              hidden={!field.showOnToday}
              onToggleHidden={() => setFieldOnToday(field.id, !field.showOnToday)}
              onChangeLabel={(text) => updateField(field.id, { name: text })}
              targetText={
                fieldTargetDrafts[field.id] ??
                (field.dailyTarget === null ? '' : String(field.dailyTarget))
              }
              onChangeTarget={(text) => editFieldTarget(field.id, text)}
              onPickUnit={() => setUnitPicker(field)}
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

        {/*
          Every value switched off leaves an empty grid, which looks broken
          rather than tidy. The way back is edit mode, so the note says so.
        */}
        {!nutritionEdit.editing && fields.length > 0 && shownFields.length === 0 ? (
          <Text style={styles.allHidden}>
            Every value is hidden. Open edit to bring one back.
          </Text>
        ) : null}

        <Pressable
          style={styles.mealsButton}
          onPress={() => setMealsOpen(true)}
          accessibilityRole="button"
        >
          {/*
            "Add meal" whether or not there are any.

            It used to read "Meals · 5" once the day had some, which named a
            place rather than an action — and the button's job never changes:
            it is how a meal gets added. The count rides alongside as a fact
            about the day, and the caret says the button opens something
            rather than acting on the spot.
          */}
          <ForkKnifeIcon size={14} color={colors.accent} />
          <Text style={styles.mealsLabel}>
            Add meal
            {meals.length > 0 ? ` · ${meals.length}` : ''}
          </Text>
          <CaretRightIcon size={13} color={colors.accent} />
        </Pressable>
      </PanelCard>

      {/*
        Sessions are only meaningful on the day they happen, so the gym and
        cardio cards hide on any other date rather than pretending a past
        Tuesday's workout can be edited from here.
      */}
      {/*
        Body weight is written for whatever day the screen is on, not only for
        today — the same freedom every other number here has. Backfilling last
        Tuesday's weigh-in has to be possible, because the sets logged against
        it are scored by it.
      */}
      <SectionDivider
        label="Body"
        icon={<ScalesIcon size={13} color={colors.textSecondary} />}
        value={weightInForce > 0 ? `${weightInForce} kg` : undefined}
      />

      <BodyWeightCard
        value={bodyWeight}
        inForce={weightInForce}
        inherited={bodyWeight === null}
        onChange={(kg) => setBodyWeight(date, kg)}
      />

      {isToday ? (
        <>
          <SectionDivider
            label="Training"
            icon={<BarbellIcon size={13} color={colors.textSecondary} />}
          />

          <View style={styles.pair}>
            <SummaryCard
              icon={<BarbellIcon size={17} color={colors.accent} />}
              title="Gym"
              sub={
                workout.entries.length === 0
                  ? 'Not started'
                  : `${workout.templateName ?? 'Workout'} · ${doneExercises}/${workout.entries.length}`
              }
              onPress={() => router.push('/today/workout')}
            />
            <SummaryCard
              icon={<SneakerMoveIcon size={17} color={colors.accent} />}
              title="Cardio"
              sub="Not started"
              onPress={() => router.push('/today/record/new')}
            />
          </View>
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
      onAdd={(name, description, items) => { addMeal(date, name, description, items); }}
      onUpdate={updateMeal}
      onRemove={removeMeal}
      onSaveRecipe={addSavedMeal}
      onAddFood={(name, per100g, imageUri, note) => addFood(name, per100g, imageUri, note)}
      onAddField={addField}
    />

    <UnitPicker
      visible={unitPicker !== null}
      label={unitPicker?.name}
      value={unitPicker?.unit ?? 'g'}
      onPick={(unit) => { if (unitPicker) updateField(unitPicker.id, { unit }); }}
      onClose={() => setUnitPicker(null)}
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

/**
 * A way into Gym or Cardio.
 *
 * These were two flat tiles with an icon loose at the top left and a line of
 * text under it — the same shape as a stat card, which is what they read as: a
 * fact about the day rather than a door out of the screen. They are the only
 * two things on Today that leave it.
 *
 * So the icon sits in a chip of its own, there is a caret where a caret
 * belongs, and the whole tile answers to a press. None of that is decoration:
 * each one is a different half of "this is a button, and it goes somewhere".
 */
function SummaryCard({ icon, title, sub, onPress }: SummaryProps) {
  return (
    <PressableScale style={styles.summary} onPress={onPress} accessibilityRole="button">
      <View style={styles.summaryTop}>
        <View style={styles.summaryIcon}>{icon}</View>
        <CaretRightIcon size={13} color={colors.textFaint} />
      </View>
      <Text style={styles.summaryTitle}>{title}</Text>
      <Text style={styles.summarySub} numberOfLines={1}>{sub}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  /* Names what the rings are, since they no longer carry a legend. */
  /*
    A chip, not a banner.

    It was the full width of the panel in a filled accent block, which gave the
    heaviest treatment on the screen to a link — and put a large panel of
    colour directly under a grid of small coloured cells, where it fought
    every one of them. Sized to its own words and resting on the panel's own
    surface, it reads as the way out that it is.
  */
  mealsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    /* Clear of the grid above it: this is a way out of the panel, not its last row. */
    marginTop: spacing.md,
    marginBottom: 12,
    paddingVertical: 9,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  mealsLabel: { ...typography.label, fontSize: 13, color: colors.accent, fontWeight: '600' },
  allHidden: {
    ...typography.caption,
    fontSize: 12.5,
    color: colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: 11,
    paddingBottom: spacing.sm,
  },
  /* 2pt of headroom put the bar almost against the chart above it. */
  /*
    Air on both sides of the bar.

    It sits between a chart above and the grid of cells below, and was close
    enough to both to read as attached to whichever you looked at first.
  */
  barWrap: { paddingHorizontal: 12, paddingBottom: spacing.lg, paddingTop: spacing.md },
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
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: 1,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  /* The icon in a chip of its own, so it reads as a badge rather than as the
     first character of the label under it. */
  summaryIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentMuted,
  },
  summaryTitle: { fontSize: 14.5, fontWeight: '600', color: colors.text },
  summarySub: { ...typography.caption, fontSize: 12.5, color: colors.textMuted },
});
