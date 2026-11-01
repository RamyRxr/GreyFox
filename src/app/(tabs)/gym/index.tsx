import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ClipboardTextIcon, ClockCounterClockwiseIcon,
  GearSixIcon, MagnifyingGlassIcon, PlusIcon, SquaresFourIcon,
} from 'phosphor-react-native';

import {
  BrowseSheet, CategoryPicker, ExerciseCard, ExerciseDetailHost, ExerciseFormHost,
  NameDialog, Screen, ScreenHeader, SectionDivider, Sparkline, TemplateBrowseHost,
  useSheet,
} from '@/components';
import {
  useAddMuscleGroup, useBestSets, useExerciseCounts, useExercises, useExerciseThumbnails, useTopSetSeries,
  useLastPerformedAll, useMuscleGroups, useWorkoutHistory, useWorkoutTemplates,
} from '@/features/gym';
import { usePinnedIds, useTogglePin } from '@/features/pins';
import { useStreak } from '@/features/settings';
import { useStrings } from '@/i18n';
import { colors, innerEdge, makeStyles, typography } from '@/theme';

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
  const t = useStrings();
  const words = t.gym;

  const router = useRouter();
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const exercises = useExercises();
  const bestSets = useBestSets();
  const thumbnails = useExerciseThumbnails();
  const topSets = useTopSetSeries();
  const lastPerformed = useLastPerformedAll();
  const pinnedExerciseIds = usePinnedIds('exercise');
  const togglePin = useTogglePin();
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
  const exerciseForm = useSheet<string | undefined>();
  const [addingCategory, setAddingCategory] = useState(false);
  const [browsingTemplates, setBrowsingTemplates] = useState(false);
  const [searching, setSearching] = useState(false);
  /** The exercise opened from the search, over the results rather than away. */
  const [reading, setReading] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const recent = exercises.slice(0, 3);
  const lastSession = history[0];

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        title={t.tabs.gym}
        subtitle={`${words.exerciseCount(exercises.length)} · ${words.categoryCount(groups.length)}`}
        streak={streak}
      />

      {/*
        Search, and the two ways to add, on one row.

        **The search did nothing at all before this** — a `Pressable` with no
        `onPress`, so the most prominent control on the tab was scenery. It
        opens the library as a window now: every exercise, filtered as you
        type, over the page rather than instead of it.

        The two add buttons moved up here from a section of their own further
        down. They are what you reach for when the search comes back empty,
        and the moment you find out a thing is missing is while looking for
        it — so they belong beside the looking, not below the fold. Icons
        rather than labels, because at this width two words would wrap and
        the pairing with the magnifier is what makes the row read as one
        control strip.
      */}
      <View style={styles.searchRow}>
        <Pressable
          style={styles.search}
          onPress={() => setSearching(true)}
          accessibilityRole="search"
          accessibilityLabel={words.searchExercises}
        >
          <MagnifyingGlassIcon size={15} color={colors.textMuted} />
          <Text style={styles.searchLabel}>{words.searchExercises}</Text>
        </Pressable>

        <AddBeside
          icon={<BarbellIcon size={16} color={colors.accent} />}
          label={words.newExercise}
          onPress={() => setPickingCategory(true)}
        />
        <AddBeside
          icon={<ClipboardTextIcon size={16} color={colors.accent} />}
          label={words.newTemplate}
          onPress={() => setBrowsingTemplates(true)}
        />
      </View>

      {/* Was a hand-rolled uppercase label; the app has a rule for this. */}
      <SectionDivider
        label={words.home.categories}
        icon={<SquaresFourIcon size={13} color={colors.textSecondary} />}
        value={String(groups.length)}
        /*
          Renaming, reordering and archiving a category all live in Settings,
          and nothing on this screen said so — the tiles are the one place you
          are looking when you want to, which makes the rule above them the
          one place the way there belongs.
        */
        /*
          One control, not two. A "+" here and a gear beside it were two ways
          into the same place — the gear opens gym settings, where adding a
          category is the first thing on the groups panel — and a rule with
          two small squares on it reads as a toolbar rather than as a heading.
        */
        action={
          <Pressable
            style={styles.ruleAction}
            onPress={() => router.push('/settings/gym')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={words.home.categorySettings}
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
                accessibilityLabel={`${group.name}, ${words.exerciseCount(count)}`}
              >
                <Text style={[styles.tileName, empty && styles.tileNameEmpty]}>
                  {group.name}
                </Text>
                <View style={styles.tileCountRow}>
                  <Text style={[styles.tileCount, empty && styles.tileCountEmpty]}>
                    {count}
                  </Text>
                  <Text style={styles.tileUnit}>
                    {words.exerciseUnit(count)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <SectionDivider
        label={words.home.browse}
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
          <Text style={styles.featureTitle}>{words.templatesTitle}</Text>
          <Text style={styles.featureSub}>
            {templates.length === 0
              ? words.home.templatesEmpty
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
          <Text style={styles.featureTitle}>{words.workoutLog}</Text>
          <Text style={styles.featureSub}>
            {lastSession
              ? words.home.logSummary(history.length, t.dates.relativeDay(lastSession.date))
              : words.nothingLogged}
          </Text>
        </View>
        <CaretRightIcon size={15} color={colors.textFaint} />
      </Pressable>

      {recent.length > 0 ? (
        <>
        <SectionDivider
          label={words.home.recent}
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
                  {bestSets[exercise.id]
                    ? `${bestSets[exercise.id].reps} × ${t.format.kg(bestSets[exercise.id].weightKg)}`
                    : words.home.noSetsYet}
                </Text>
                {/*
                  The real series, or nothing. This drew the same five
                  climbing numbers on every card whatever the exercise had
                  done — a graph of an invented improvement.
                */}
                {topSets[exercise.id]?.length ? (
                  <Sparkline values={topSets[exercise.id]} height={14} />
                ) : null}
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
          exerciseForm.show(groupId);
        }}
      />

      <ExerciseFormHost
        key={`exercise-form-${exerciseForm.opens}`}
        visible={exerciseForm.open}
        exerciseId={null}
        initialGroupId={exerciseForm.subject ?? undefined}
        onClose={() => exerciseForm.hide()}
      />

      <TemplateBrowseHost
        visible={browsingTemplates}
        onClose={() => setBrowsingTemplates(false)}
        onOpenExercise={(exerciseId) => {
          setBrowsingTemplates(false);
          router.push(`/gym/exercise/${exerciseId}`);
        }}
      />

      {/*
        The library, searchable, as a window.

        `BrowseSheet` is the same component the workout builder picks
        exercises with, which is the point: searching the library from Gym
        and searching it mid-session are the same act, and two hand-rolled
        search lists would drift apart by a field within a month.
      */}
      <BrowseSheet
        window
        size="tall"
        visible={searching && reading === null}
        title={words.searchExercises}
        onClose={() => setSearching(false)}
        items={exercises}
        // Hundreds of exercises: drawn a screen at a time. The rows also read
        // pins and history, so those are named for the list to redraw on.
        virtualized
        extraData={[pinnedExerciseIds, lastPerformed, bestSets, thumbnails]}
        keyOf={(exercise) => exercise.id}
        nameText={(exercise) => exercise.name}
        searchText={(exercise) =>
          `${exercise.name} ${exercise.equipment ?? ''} ${
            groups.find((group) => group.id === exercise.muscleGroupId)?.name ?? ''
          }`
        }
        placeholder={words.searchExercises}
        emptyHint={exercises.length === 0 ? words.home.libraryEmpty : words.nothingMatches}
        emptyIcon={<BarbellIcon size={24} color={colors.textFaint} />}
        onNew={() => { setSearching(false); setPickingCategory(true); }}
        newLabel={words.newExercise}
        renderItem={(exercise) => (
          <ExerciseCard
            exercise={exercise}
            pinned={pinnedExerciseIds.includes(exercise.id)}
            last={lastPerformed[exercise.id]}
            best={bestSets[exercise.id]}
            thumbUri={thumbnails[exercise.id]}
            onOpen={() => setReading(exercise.id)}
            onTogglePin={() => togglePin('exercise', exercise.id)}
          />
        )}
      />

      {/* Over the results, so closing it returns to the search, not the tab. */}
      <ExerciseDetailHost
        visible={reading !== null && editing === null}
        exerciseId={reading}
        onClose={() => setReading(null)}
        onEdit={() => setEditing(reading)}
      />

      {/* Keyed per open, so each edit starts from the exercise as it is now. */}
      <ExerciseFormHost
        key={`search-exercise-edit-${editing ?? 'none'}`}
        visible={editing !== null}
        exerciseId={editing}
        onClose={() => setEditing(null)}
      />

      <NameDialog
        visible={addingCategory}
        title={words.home.newCategory}
        label={words.name}
        placeholder={words.home.categoryPlaceholder}
        onCancel={() => setAddingCategory(false)}
        onSubmit={(name) => {
          addMuscleGroup(name);
          setAddingCategory(false);
        }}
      />
    </Screen>
  );
}

/**
 * One of the two add buttons beside the search.
 *
 * Square and icon-only: at this width a label would wrap, and next to the
 * magnifier the three shapes read as one strip of controls rather than as a
 * search with two unrelated things after it. The plus is a badge on the
 * corner rather than a second icon, so the button still says *what* it makes
 * before it says that it makes one.
 */
function AddBeside({
  icon, label, onPress,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
}) {
  const styles = useStyles();

  return (
    <Pressable
      style={styles.addBeside}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {icon}
      <View style={styles.addBadge}>
        <PlusIcon size={8} color={colors.onAccent} weight="bold" />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  searchRow: { flexDirection: 'row', alignItems: 'stretch', gap: t.spacing.sm },
  addBeside: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /* On the corner, so the icon still says which thing gets made. */
  addBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 13,
    height: 13,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  search: {
    flex: 1,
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
    boxShadow: innerEdge(t.colors),
  },
  /*
    An edge, not only a paler fill.

    A group with nothing in it read as loose text on the page rather than as a
    tile you can press. It was distinguished from a filled tile purely by
    swapping `surface` for `inset`, and at the light end of the ramp that step
    is about five points of L* — a real difference between two adjacent
    blocks, and not nearly enough to draw a box on its own.

    `divider` is the app's existing "this is a container" line — cards, the
    back button, windows and sheets all use it — and it sits ~17 points of L*
    off the page in *both* schemes, so the tile reads as a control either way.
    The fill stays the recessed one: empty should still look emptier.
  */
  tileEmpty: {
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderTopColor: t.colors.divider,
  },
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
  /*
    `textFaint`, not `neutral700`.

    The ramp steps are there for the semantic tokens to be built from, not for
    components to reach into — and this one reached in for a *number*.
    `neutral700` is 1.8:1 on the recessed fill in light and 2.4:1 in dark, so
    the zero on an empty tile was below the threshold for text in both
    schemes. `textFaint` is the token that means "present but quiet" and it is
    measured: 4.4:1 and 3.6:1 on the same grounds.
  */
  tileCountEmpty: { color: t.colors.textFaint },
  tileUnit: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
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
    boxShadow: innerEdge(t.colors),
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
