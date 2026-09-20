import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ClipboardTextIcon, ClockCounterClockwiseIcon,
  GearSixIcon, MagnifyingGlassIcon, PlusIcon, SquaresFourIcon,
} from 'phosphor-react-native';

import {
  CategoryPicker, ExerciseFormHost, NameDialog, Screen, ScreenHeader, SectionDivider,
  Sparkline, TemplateBrowseHost,
} from '@/components';
import {
  useAddMuscleGroup, useBestWeights, useExerciseCounts, useExercises, useMuscleGroups,
  useWorkoutHistory, useWorkoutTemplates,
} from '@/features/gym';
import { useStreak } from '@/features/settings';
import { formatKg, relativeDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

/**
 * `muscle-groups` — the entry point to the exercise library.
 *
 * The Gym tab is a *catalogue*: it says which exercises exist and what has been
 * done with them, never what is being done right now. Logging lives in the
 * Today tab, which keeps every write path in one place.
 *
 * Order matters here: the categories are the library's structure and come
 * first; the things you *do* to the library — add an exercise, add a category —
 * sit under it as their own actions; then templates and the workout log, which
 * are collections built on top; and recent exercises last, as a shortcut for
 * the common case rather than the organising principle.
 */
export default function MuscleGroupsScreen() {
  const styles = useStyles();

  const router = useRouter();
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const exercises = useExercises();
  const best = useBestWeights();
  const templates = useWorkoutTemplates();
  const history = useWorkoutHistory();
  const addMuscleGroup = useAddMuscleGroup();
  const streak = useStreak();

  const [pickingCategory, setPickingCategory] = useState(false);

  /*
    Creating an exercise is a window, not a page.

    `opens` remounts the form each time it is opened, so a draft abandoned last
    time does not reappear — the same key trick the Settings sheets use.
  */
  const [exerciseForm, setExerciseForm] = useState<{
    open: boolean; groupId?: string; opens: number;
  }>({ open: false, opens: 0 });
  const [addingCategory, setAddingCategory] = useState(false);
  const [browsingTemplates, setBrowsingTemplates] = useState(false);

  const recent = exercises.slice(0, 3);
  const lastSession = history[0];

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        title="Gym"
        subtitle={`${exercises.length} exercises · ${groups.length} categories`}
        streak={streak}
      />

      <Pressable style={styles.search} accessibilityRole="search">
        <MagnifyingGlassIcon size={15} color={colors.textMuted} />
        <Text style={styles.searchLabel}>Search exercises</Text>
      </Pressable>

      {/* Was a hand-rolled uppercase label; the app has a rule for this. */}
      <SectionDivider
        label="Categories"
        icon={<SquaresFourIcon size={13} color={colors.textSecondary} />}
        value={String(groups.length)}
        /*
          Renaming, reordering and archiving a category all live in Settings,
          and nothing on this screen said so — the tiles are the one place you
          are looking when you want to, which makes the rule above them the
          one place the way there belongs.
        */
        action={
          <Pressable
            style={styles.ruleAction}
            onPress={() => router.push('/settings/gym')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Category settings"
          >
            <GearSixIcon size={14} color={colors.textSecondary} />
          </Pressable>
        }
      />

      <View style={styles.section}>
        <View style={styles.grid}>
          {groups.map((group) => {
            const count = counts[group.id] ?? 0;
            const empty = count === 0;
            return (
              <Pressable
                key={group.id}
                style={[styles.tile, empty && styles.tileEmpty]}
                onPress={() => router.push(`/gym/group/${group.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`${group.name}, ${count} exercises`}
              >
                <Text style={[styles.tileName, empty && styles.tileNameEmpty]}>
                  {group.name}
                </Text>
                <View style={styles.tileCountRow}>
                  <Text style={[styles.tileCount, empty && styles.tileCountEmpty]}>
                    {count}
                  </Text>
                  <Text style={styles.tileUnit}>
                    {count === 1 ? 'exercise' : 'exercises'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <SectionDivider
        label="Add"
        icon={<PlusIcon size={13} color={colors.textSecondary} />}
      />

      {/* The two ways to grow the library, side by side and equally weighted. */}
      <View style={styles.actions}>
        <Pressable
          style={styles.action}
          onPress={() => setPickingCategory(true)}
          accessibilityRole="button"
        >
          <BarbellIcon size={17} color={colors.accent} />
          <Text style={styles.actionLabel}>New exercise</Text>
        </Pressable>
        <Pressable
          style={styles.action}
          onPress={() => setAddingCategory(true)}
          accessibilityRole="button"
        >
          <SquaresFourIcon size={17} color={colors.accent} />
          <Text style={styles.actionLabel}>New category</Text>
        </Pressable>
      </View>

      <SectionDivider
        label="Browse"
        icon={<ClipboardTextIcon size={13} color={colors.textSecondary} />}
      />

      {/*
        A window, not a trip to Settings. Tapping something in Gym and landing
        on the Settings screen — which also holds rest defaults and
        measurement kinds — loses the tab you were in to find the one list you
        wanted. See `TemplateBrowseHost`.
      */}
      <Pressable
        style={styles.feature}
        onPress={() => setBrowsingTemplates(true)}
        accessibilityRole="button"
      >
        <View style={styles.featureIcon}>
          <ClipboardTextIcon size={20} color={colors.accent} />
        </View>
        <View style={styles.featureText}>
          <Text style={styles.featureTitle}>Workout templates</Text>
          <Text style={styles.featureSub}>
            {templates.length === 0
              ? 'Build a repeatable session'
              : templates.map((template) => template.name).join(' · ')}
          </Text>
        </View>
        <CaretRightIcon size={15} color={colors.textFaint} />
      </Pressable>

      <Pressable
        style={styles.feature}
        onPress={() => router.push('/gym/history')}
        accessibilityRole="button"
      >
        <View style={styles.featureIcon}>
          <ClockCounterClockwiseIcon size={20} color={colors.gold} />
        </View>
        <View style={styles.featureText}>
          <Text style={styles.featureTitle}>Workout log</Text>
          <Text style={styles.featureSub}>
            {lastSession
              ? `${history.length} sessions · last ${relativeDay(lastSession.date)}`
              : 'Nothing logged yet'}
          </Text>
        </View>
        <CaretRightIcon size={15} color={colors.textFaint} />
      </Pressable>

      {recent.length > 0 ? (
        <>
        <SectionDivider
          label="Recent"
          icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        />
        <View style={styles.section}>
          <View style={styles.recentRow}>
            {recent.map((exercise) => (
              <Pressable
                key={exercise.id}
                style={styles.recentCard}
                accessibilityRole="button"
                onPress={() => router.push(`/gym/exercise/${exercise.id}`)}
              >
                <Text style={styles.recentName} numberOfLines={1}>{exercise.name}</Text>
                <Text style={styles.recentBest}>
                  {best[exercise.id] ? `${formatKg(best[exercise.id])} best` : 'No sets yet'}
                </Text>
                <Sparkline values={[70, 72.5, 75, 75, 77.5]} height={14} />
              </Pressable>
            ))}
          </View>
        </View>
        </>
      ) : null}

      <CategoryPicker
        visible={pickingCategory}
        groups={groups}
        counts={counts}
        onCancel={() => setPickingCategory(false)}
        onAddGroup={addMuscleGroup}
        onPick={(groupId) => {
          setPickingCategory(false);
          setExerciseForm({ open: true, groupId, opens: exerciseForm.opens + 1 });
        }}
      />

      <ExerciseFormHost
        key={`exercise-form-${exerciseForm.opens}`}
        visible={exerciseForm.open}
        exerciseId={null}
        initialGroupId={exerciseForm.groupId}
        onClose={() => setExerciseForm((current) => ({ ...current, open: false }))}
      />

      <TemplateBrowseHost
        visible={browsingTemplates}
        onClose={() => setBrowsingTemplates(false)}
        onOpenExercise={(exerciseId) => {
          setBrowsingTemplates(false);
          router.push(`/gym/exercise/${exerciseId}`);
        }}
      />

      <NameDialog
        visible={addingCategory}
        title="New category"
        label="Name"
        placeholder="Calves"
        onCancel={() => setAddingCategory(false)}
        onSubmit={(name) => {
          addMuscleGroup(name);
          setAddingCategory(false);
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  searchLabel: { ...typography.value, color: t.colors.textFaint },
  section: { gap: t.spacing.sm },
  /* On a section rule, so it reads as belonging to the section not the name. */
  ruleAction: {
    width: 26,
    height: 26,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  tile: {
    width: '48%',
    flexGrow: 1,
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    gap: 6,
  },
  tileEmpty: { backgroundColor: t.colors.inset },
  tileName: { fontSize: 14, fontWeight: '500', color: t.colors.text },
  tileNameEmpty: { color: t.colors.textSecondary },
  tileCountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  tileCount: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  tileCountEmpty: { color: t.colors.neutral700 },
  tileUnit: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  actions: { flexDirection: 'row', gap: t.spacing.sm },
  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
  },
  actionLabel: { ...typography.label, color: t.colors.accent, fontWeight: '600' },
  // Bigger than a row, smaller than a card of its own — these are destinations,
  // not list items.
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  featureIcon: {
    width: 42, height: 42, borderRadius: t.radius.md,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  featureText: { flex: 1, gap: 2 },
  featureTitle: { fontSize: 15, fontWeight: '600', color: t.colors.text },
  featureSub: { ...typography.caption, color: t.colors.textMuted },
  recentRow: { flexDirection: 'row', gap: t.spacing.sm },
  recentCard: {
    flex: 1,
    padding: 11,
    borderRadius: t.radius.xl,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    gap: 5,
  },
  recentName: { fontSize: 12.5, fontWeight: '500', color: t.colors.text },
  recentBest: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
}));
