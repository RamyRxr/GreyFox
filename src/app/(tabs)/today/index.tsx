import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, CheckIcon, ClockIcon, ForkKnifeIcon, ListChecksIcon,
  PencilSimpleIcon, ScalesIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  AddCell, AddCategoryDialog, AddFieldDialog, BodyWeightCard, DayStrip,
  Grid, GridCell,
  HeroStreak, MealsSheet, PanelCard, PanelDivider, PressableScale, ProgressBars,
  Screen, ScreenHeader,
  SectionDivider, StackedBar,
  TaskReader, TodoCard, UnitPicker, useHoursPanel, useNutritionPanel,
} from '@/components';
import { useBodyWeights, useSetBodyWeight, useWeightTrend } from '@/features/body';
import { useWeek } from '@/features/days';
import {
  useAddTodo, useMoveTodo, useRemoveTodo, useTodos, useToggleTodo,
} from '@/features/todos';
import { isEntryComplete, useSessionsOn, useWorkout } from '@/features/gym';
import { useActiveRecording, useCardioOn } from '@/features/cardio';
import { useSettings, useStreak, useUpdateSettings } from '@/features/settings';
import {
  HOURS_IN_DAY, formatCount, formatFullDate, formatKm, parseNumber, plural, todayKey,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { DateKey, NutritionField, TodoItem } from '@/types';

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
  const styles = useStyles();

  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const settings = useSettings();

  const [date, setDate] = useState<DateKey>(params.date ?? todayKey());

  const weightTrend = useWeightTrend(date);
  const weightHistory = useBodyWeights();
  const [bodyEditing, setBodyEditing] = useState(false);
  const setBodyWeight = useSetBodyWeight();
  /* What was actually run today, so the cardio card can stop guessing. */
  const cardioToday = useCardioOn(date);
  /* A session left running, which the Cardio card below says rather than hides. */
  const recording = useActiveRecording();

  /*
    Arriving from another tab with a date carries that date in.

    Adjusted while rendering, when the parameter changes, rather than in an
    effect: an effect would paint the old day first and then the new one, a
    frame of the wrong date on every arrival.
  */
  const [carriedDate, setCarriedDate] = useState(params.date);
  if (params.date !== carriedDate) {
    setCarriedDate(params.date);
    if (params.date) setDate(params.date);
  }

  const isToday = date === todayKey();
  const isFuture = date > todayKey();

  /*
    Two domains, two hooks, and the markup below untouched.

    Each returns the names this screen already used, so extracting the state
    did not mean re-reading four hundred lines of JSX to check it still
    matched. The panels' markup stays here because the dialogs that belong to
    them must render outside `Screen` — see the note above them.
  */
  const {
    categories, hourEntries, setHourEntry, addCategory, archiveCategory, updateCategory,
    hoursEdit, targetDrafts, rejectedTargets, editTarget, closeHoursEdit,
    hourSegments, totalHours, targetSegments, freeHours, hourRings,
    targetOf, targetsLocked, maxForNewCategory,
  } = useHoursPanel(date);

  const {
    fields, nutritionTotals, meals, addMeal, updateMeal, removeMeal,
    foods, addFood, savedMeals, addSavedMeal, removeSavedMeal,
    addField, updateField, setFieldOnToday,
    nutritionEdit, fieldTargetDrafts, editFieldTarget, closeNutritionEdit,
    shownFields, gridFields, nutritionRings, unitBars,
    fieldTargetOf, fieldTargetsLocked,
  } = useNutritionPanel(date);

  const todos = useTodos(date);
  const addTodo = useAddTodo();
  const toggleTodo = useToggleTodo();
  const removeTodo = useRemoveTodo();
  const moveTodo = useMoveTodo();
  const updateSettings = useUpdateSettings();

  const workout = useWorkout();
  /* What is already filed today, so the card can tell "none" from "done". */
  const doneToday = useSessionsOn(todayKey());
  const streak = useStreak();
  const week = useWeek(date, settings.startOfWeek);

  const [dialog, setDialog] = useState<'category' | 'field' | null>(null);
  const [mealsOpen, setMealsOpen] = useState(false);
  /*
    Which field's unit is being chosen, or null.

    The whole field rather than its id: the picker names what it is about in
    its subtitle, and looking that back up from an id on every render is work
    to arrive at something we already had in hand when the chip was tapped.
  */
  const [unitPicker, setUnitPicker] = useState<NutritionField | null>(null);
  /** The task being read in full, or null. See `TaskReader`. */
  const [openTask, setOpenTask] = useState<TodoItem | null>(null);

  const activeDays = week.filter((day) => day.state === 'completed').length;
  const doneExercises = workout.entries.filter(isEntryComplete).length;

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
        onOpenTask={setOpenTask}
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

        {/*
          Said once, above the grid, rather than left for the lock icons to
          explain: the question on a past day is "why won't this take my
          number", and the answer is a rule rather than a fault.
        */}
        {hoursEdit.editing && targetsLocked ? (
          <Text style={styles.lockedNote}>{LOCKED_GOALS_NOTE}</Text>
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
              target={targetOf(category.id)}
              targetText={targetDrafts[category.id] ?? targetToText(targetOf(category.id))}
              onChangeTarget={(text) => editTarget(category.id, text)}
              targetRejected={rejectedTargets[category.id]}
              targetLocked={targetsLocked}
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
            : `${meals.length} ${plural(meals.length, 'meal')}`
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
              caption={`${formatCount(bar.total, 0)} ${bar.unit} tracked`}
            />
          </View>
        ))}

        {/*
          These totals are the sum of the day's meals, so the cells open the
          meal list rather than accepting a number that would have nothing
          behind it. The target still shows beside the total — reading "40 of
          160" is the whole point of having set one.
        */}
        {nutritionEdit.editing && fieldTargetsLocked ? (
          <Text style={styles.lockedNote}>{LOCKED_GOALS_NOTE}</Text>
        ) : null}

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
              targetText={fieldTargetDrafts[field.id] ?? targetToText(fieldTargetOf(field.id))}
              onChangeTarget={(text) => editFieldTarget(field.id, text)}
              targetLocked={fieldTargetsLocked}
              onPickUnit={() => setUnitPicker(field)}
              wide
              readOnly
              onPress={() => setMealsOpen(true)}
              target={fieldTargetOf(field.id)}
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
        value={weightTrend.current !== null ? `${weightTrend.current} kg` : undefined}
        /*
          The card reads by default and only asks when told to. Weight is a
          number you change once a week and look at every day, so the fields
          were a form standing permanently open over a figure nobody was
          editing — see `BodyWeightCard`.
        */
        action={
          <Pressable
            style={[styles.bodyEdit, bodyEditing && styles.bodyEditOn]}
            onPress={() => setBodyEditing((on) => !on)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityState={{ expanded: bodyEditing }}
            accessibilityLabel={bodyEditing ? 'Done editing body' : 'Edit weight and height'}
          >
            {bodyEditing
              ? <CheckIcon size={14} color={colors.onAccent} weight="bold" />
              : <PencilSimpleIcon size={14} color={colors.accent} />}
          </Pressable>
        }
      />

      <BodyWeightCard
        trend={weightTrend}
        onChange={(kg) => setBodyWeight(date, kg)}
        heightM={settings.heightM}
        onChangeHeight={(metres) => updateSettings({ heightM: metres })}
        history={weightHistory}
        date={date}
        editing={bodyEditing}
      />

      {isToday ? (
        <>
          <SectionDivider
            label="Training"
            icon={<BarbellIcon size={13} color={colors.textSecondary} />}
          />

          <View style={styles.pair}>
            {/*
              Three states, and the card says which one it is in.

              "Not started" was the answer whether you had done nothing or
              had already finished two sessions, because the card only knew
              about the workout in progress — a day's finished work was
              invisible from the screen you start it on.
            */}
            <SummaryCard
              icon={<BarbellIcon size={20} color={colors.accent} />}
              title="Today's workout"
              sub={
                workout.entries.length > 0
                  ? `${workout.templateName ?? 'In progress'} · ${doneExercises}/${workout.entries.length} done`
                  : doneToday.length > 0
                    ? `${doneToday.length} ${plural(doneToday.length, 'session')} logged. Go again?`
                    : 'Nothing yet. Pick a day and get under the bar.'
              }
              onPress={() => router.push('/today/workout')}
            />
            {/*
              The same three states the workout card has, for the same reason.

              **This said "Not started" from a string literal.** It said it
              after a 10 km run as readily as before one — the comment on the
              card above describes fixing exactly this fault, and the card
              beside it kept it. A summary that cannot be wrong is not a
              summary; it is a label.
            */}
            <SummaryCard
              icon={<SneakerMoveIcon size={20} color={colors.accent} />}
              title="Cardio"
              sub={
                recording
                  ? `${recording.typeName} · ${recording.clock.runningSince === null ? 'paused' : 'in progress'}`
                  : cardioToday.length === 0
                    ? 'Nothing yet. Get out the door?'
                    : `${cardioToday.length} ${plural(cardioToday.length, 'session')}`
                      + ` · ${formatKm(cardioToday.reduce((sum, s) => sum + s.distanceM, 0), 1)}`
              }
              /*
                A running session opens straight into its live window: the card
                said "in progress", so the tap means "take me to it".
              */
              onPress={() => router.push(recording ? '/today/cardio?live=1' : '/today/cardio')}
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
      onUnsaveRecipe={removeSavedMeal}
      onAddFood={(name, per100g, imageUri, note) => addFood(name, per100g, imageUri, note)}
      onAddField={addField}
    />

    <TaskReader task={openTask} onClose={() => setOpenTask(null)} />

    <UnitPicker
      visible={unitPicker !== null}
      label={unitPicker?.name}
      value={unitPicker?.unit ?? 'g'}
      onPick={(unit) => { if (unitPicker) updateField(unitPicker.id, { unit }); }}
      onClose={() => setUnitPicker(null)}
    />

    <AddCategoryDialog
      visible={dialog === 'category'}
      maxTarget={maxForNewCategory}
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

/** A goal as input text. No goal is an empty box, not "0" — they differ. */
function targetToText(target: number | null): string {
  return target === null ? '' : String(target);
}

/** Shown in edit mode on a past day, above each grid whose goals it locks. */
const LOCKED_GOALS_NOTE =
  'A past day keeps the goals it had. What you logged can still be changed — to change a goal, open today or a later day.';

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
/**
 * Centred, because the card is a door rather than a row.
 *
 * The icon used to sit top-left with a caret opposite it and the words
 * underneath, which is the shape of a list item — and these two are not a
 * list, they are the two things you can start. Stacked down the middle they
 * read as a pair of buttons, which is what they are.
 */
function SummaryCard({ icon, title, sub, onPress }: SummaryProps) {
  const styles = useStyles();

  return (
    <PressableScale style={styles.summary} onPress={onPress} accessibilityRole="button">
      <View style={styles.summaryIcon}>{icon}</View>
      <Text style={styles.summaryTitle}>{title}</Text>
      <Text style={styles.summarySub} numberOfLines={2}>{sub}</Text>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  /* On the Body rule: turns the card's two figures into fields and back. */
  bodyEdit: {
    width: 26,
    height: 26,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
  bodyEditOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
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
    marginTop: t.spacing.md,
    marginBottom: 12,
    paddingVertical: 9,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  mealsLabel: { ...typography.label, fontSize: 13, color: t.colors.accent, fontWeight: '600' },
  /* The same quiet caption as `allHidden`: a rule being stated, not an error. */
  lockedNote: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: 11,
    paddingBottom: t.spacing.sm,
  },
  allHidden: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: 11,
    paddingBottom: t.spacing.sm,
  },
  /* 2pt of headroom put the bar almost against the t.chart above it. */
  /*
    Air on both sides of the bar.

    It sits between a t.chart above and the grid of cells below, and was close
    enough to both to read as attached to whichever you looked at first.
  */
  barWrap: { paddingHorizontal: 12, paddingBottom: t.spacing.lg, paddingTop: t.spacing.md },
  pair: { flexDirection: 'row', gap: t.spacing.sm },
  contextNote: {
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  contextText: { ...typography.caption, color: t.colors.textMuted, lineHeight: 16 },
  summary: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.md,
    gap: 4,
  },
  /* A disc rather than a rounded square: round reads as a button face. */
  summaryIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
    marginBottom: 4,
  },
  summaryTitle: { fontSize: 15, fontWeight: '600', color: t.colors.text, textAlign: 'center' },
  summarySub: { ...typography.caption, fontSize: 12.5, color: t.colors.textMuted },
}));
