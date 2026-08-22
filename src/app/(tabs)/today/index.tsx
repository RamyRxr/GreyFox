import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, ClockIcon, ForkKnifeIcon, SneakerMoveIcon } from 'phosphor-react-native';

import {
  AddButton, AddCell, Card, CardLabel, Grid, GridCell, NameDialog, Screen, ScreenHeader,
} from '@/components';
import {
  useAddHourCategory, useArchiveHourCategory, useHourCategories, useHourEntries,
  useSetHourEntry,
} from '@/features/hours';
import {
  useAddNutritionField, useArchiveNutritionField, useNutritionEntries,
  useNutritionFields, useSetNutritionEntry,
} from '@/features/nutrition';
import { useWorkout } from '@/features/gym';
import { useStreak } from '@/features/settings';
import { parseNumber, todayKey } from '@/lib';
import { categoryColors, colors, radius, spacing, typography } from '@/theme';

/**
 * `today` — the app's home screen and its only real write surface.
 *
 * `today-edit` in the prototype is not a separate screen: it is this one with
 * `editing` flipped, which swaps each cell's colour dot for a remove button.
 * Keeping it as state avoids maintaining two copies of a screen that differ by
 * one affordance.
 */
export default function TodayScreen() {
  const router = useRouter();
  const date = todayKey();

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
  const streak = useStreak();

  const [editingHours, setEditingHours] = useState(false);
  const [editingNutrition, setEditingNutrition] = useState(false);
  const [dialog, setDialog] = useState<'category' | 'field' | null>(null);

  const loggedExercises = workout.entries.filter((entry) => entry.sets.length > 0).length;

  return (
    <Screen>
      <ScreenHeader kicker={formatToday(date)} title={greeting()} streak={streak} />

      <Card highlighted={editingHours}>
        <CardLabel
          icon={<ClockIcon size={14} color={colors.textMuted} />}
          action={<EditToggle editing={editingHours} onPress={() => setEditingHours((v) => !v)} />}
        >
          Hours
        </CardLabel>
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
          Nutrition
        </CardLabel>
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
  pair: { flexDirection: 'row', gap: spacing.sm },
  summary: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: 9,
    paddingHorizontal: 12,
    gap: 2,
  },
  summaryTitle: { fontSize: 13.5, fontWeight: '500', color: colors.text, marginTop: 4 },
  summarySub: { ...typography.caption, color: colors.textMuted },
});
