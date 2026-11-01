import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CheckIcon, ListChecksIcon, PencilSimpleIcon, ScalesIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  AddCategoryDialog, AddFieldDialog, BodyWeightCard, DayStrip, HeroStreak, HoursPanel,
  MealsSheet, NutritionPanel, PressableScale, Screen, ScreenHeader, SectionDivider,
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
import { useStrings } from '@/i18n';
import { builtInName } from '@/i18n/built-in';
import { isDateKey, todayKey } from '@/lib';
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
  const t = useStrings();
  const words = t.today.screen;

  const router = useRouter();
  const params = useLocalSearchParams<{ date?: string }>();
  const settings = useSettings();

  /*
    A date from a link is checked before anything is written against it.

    This screen writes: a link carrying `?date=hello` used to open a day called
    "hello", and anything logged there was saved under it for good. One that is
    not a real day opens today instead. See `isDateKey`.
  */
  const linkedDate = isDateKey(params.date) ? params.date : undefined;
  const [date, setDate] = useState<DateKey>(linkedDate ?? todayKey());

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
  const [carriedDate, setCarriedDate] = useState(linkedDate);
  if (linkedDate !== carriedDate) {
    setCarriedDate(linkedDate);
    if (linkedDate) setDate(linkedDate);
  }

  const isToday = date === todayKey();
  const isFuture = date > todayKey();

  /*
    The two panels are their own components; their state stays here.

    The dialogs that belong to them — adding a category or a field, the unit
    picker, the meals sheet — must render outside `Screen` (see the note above
    them), and they read the same state the panels do. So the screen holds both
    hooks and hands each panel the whole of its own.
  */
  const hours = useHoursPanel(date);
  const nutrition = useNutritionPanel(date);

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
        subtitle={isToday ? t.common.today : isFuture ? words.subtitleFuture : words.subtitlePast}
        title={isToday ? greeting(words.greeting) : words.dayTitle(t.dates.fullDate(date))}
        streak={streak}
      />

      <HeroStreak
        streak={streak}
        caption={streak === 0 ? words.streakStart : words.activeDays(activeDays)}
      />

      <DayStrip selected={date} onSelectDay={setDate} allowFuture />

      {!isToday ? (
        <View style={styles.contextNote}>
          <Text style={styles.contextText}>
            {isFuture ? words.futureNote : words.pastNote}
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
        label={words.plan}
        icon={<ListChecksIcon size={13} color={colors.textSecondary} />}
        caption={settings.todoMode === 'matrix' ? words.planMatrix : words.planSimple}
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

      <HoursPanel
        date={date}
        panel={hours}
        dimmed={nutrition.nutritionEdit.editing}
        onAddCategory={() => setDialog('category')}
        onOpenSettings={() => router.push('/(tabs)/settings/home')}
      />

      <NutritionPanel
        panel={nutrition}
        dimmed={hours.hoursEdit.editing}
        onAddField={() => setDialog('field')}
        onPickUnit={setUnitPicker}
        onOpenMeals={() => setMealsOpen(true)}
        onOpenSettings={() => router.push('/(tabs)/settings/nutrition')}
      />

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
        label={words.body}
        icon={<ScalesIcon size={13} color={colors.textSecondary} />}
        value={weightTrend.current !== null ? t.today.kg(weightTrend.current) : undefined}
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
            accessibilityLabel={bodyEditing ? words.bodyDone : words.bodyEdit}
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
            label={words.training}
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
              title={words.workoutTitle}
              sub={
                workout.entries.length > 0
                  ? words.workoutProgress(
                    workout.templateName ?? words.inProgress,
                    doneExercises,
                    workout.entries.length,
                  )
                  : doneToday.length > 0
                    ? words.sessionsLogged(doneToday.length)
                    : words.workoutNothing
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
              title={words.cardioTitle}
              sub={
                recording
                  ? words.recordingState(
                    builtInName(t.language, 'cardioType', recording.typeName),
                    recording.clock.runningSince === null,
                  )
                  : cardioToday.length === 0
                    ? words.cardioNothing
                    : words.cardioSessions(
                      cardioToday.length,
                      t.format.km(cardioToday.reduce((sum, s) => sum + s.distanceM, 0), 1),
                    )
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
      fields={nutrition.fields}
      meals={nutrition.meals}
      foods={nutrition.foods}
      savedMeals={nutrition.savedMeals}
      onClose={() => setMealsOpen(false)}
      onAdd={(name, description, items) => { nutrition.addMeal(date, name, description, items); }}
      onUpdate={nutrition.updateMeal}
      onRemove={nutrition.removeMeal}
      onSaveRecipe={nutrition.addSavedMeal}
      onUnsaveRecipe={nutrition.removeSavedMeal}
      onAddFood={(name, per100g, imageUri, note) => nutrition.addFood(name, per100g, imageUri, note)}
      onAddField={nutrition.addField}
    />

    <TaskReader task={openTask} onClose={() => setOpenTask(null)} />

    <UnitPicker
      visible={unitPicker !== null}
      label={unitPicker?.name}
      value={unitPicker?.unit ?? 'g'}
      onPick={(unit) => { if (unitPicker) nutrition.updateField(unitPicker.id, { unit }); }}
      onClose={() => setUnitPicker(null)}
    />

    <AddCategoryDialog
      visible={dialog === 'category'}
      maxTarget={hours.maxForNewCategory}
      onCancel={() => setDialog(null)}
      onSubmit={(name, color, targetHours) => {
        hours.addCategory(name, color, targetHours);
        setDialog(null);
      }}
    />
    <AddFieldDialog
      visible={dialog === 'field'}
      onCancel={() => setDialog(null)}
      onSubmit={(name, unit, color, dailyTarget) => {
        nutrition.addField(name, unit, color, dailyTarget);
        setDialog(null);
      }}
    />
    </>
  );
}

/** The greeting for the hour, in the words the screen hands it. */
function greeting(words: { morning: string; afternoon: string; evening: string }): string {
  const hour = new Date().getHours();
  if (hour < 12) return words.morning;
  if (hour < 18) return words.afternoon;
  return words.evening;
}

interface SummaryProps {
  icon: React.ReactNode;
  title: string;
  sub: string;
  onPress: () => void;
}

/**
 * A way into Gym or Cardio — the only two things on Today that leave it.
 *
 * Centred, because the card is a door rather than a row. It began as a flat
 * tile with an icon loose at the top left, which read as a stat card — a fact
 * about the day — and then as a list item, icon and caret opposite each other.
 * It is neither: these are the two things you can start, so the icon sits in a
 * disc of its own, stacked down the middle with the words, and the whole tile
 * answers to a press.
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
