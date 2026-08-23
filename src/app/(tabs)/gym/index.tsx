import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MagnifyingGlassIcon, PlusIcon } from 'phosphor-react-native';

import { Card, CardLabel, Row, Screen, ScreenHeader, Sparkline } from '@/components';
import {
  useBestWeights, useExerciseCounts, useExercises, useMuscleGroups, useWorkoutTemplates,
} from '@/features/gym';
import { useStreak } from '@/features/settings';
import { formatKg } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * `muscle-groups` — the entry point to the exercise library.
 *
 * The Gym tab is a *catalogue*: it says which exercises exist, never what was
 * done today. Logging lives in the Today tab, which keeps every write path in
 * one place.
 *
 * The tiles answer one question — how many exercises are filed here — and
 * nothing else. An earlier version put weekly volume on them, which is a
 * training statistic and belongs on the Home tab, not in a library index.
 */
export default function MuscleGroupsScreen() {
  const router = useRouter();
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const exercises = useExercises();
  const best = useBestWeights();
  const templates = useWorkoutTemplates();
  const streak = useStreak();

  const recent = exercises.slice(0, 2);

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        subtitle={`${exercises.length} exercises`}
        title="Gym"
        streak={streak}
      />

      <Pressable style={styles.search} accessibilityRole="search">
        <MagnifyingGlassIcon size={15} color={colors.textMuted} />
        <Text style={styles.searchLabel}>Search exercises</Text>
      </Pressable>

      {recent.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>RECENT</Text>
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
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>MUSCLE GROUPS</Text>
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

      <Card>
        <CardLabel>Library</CardLabel>
        <Row
          label="New exercise"
          accent
          icon={<PlusIcon size={16} color={colors.accent} />}
          onPress={() => router.push('/gym/exercise/new')}
        />
        <Row
          label="Workout templates"
          value={String(templates.length)}
          onPress={() => router.push('/gym/templates')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  searchLabel: { ...typography.value, color: colors.textFaint },
  section: { gap: spacing.sm },
  sectionLabel: { ...typography.cardLabel, color: colors.textMuted },
  recentRow: { flexDirection: 'row', gap: spacing.sm },
  recentCard: {
    flex: 1,
    padding: 11,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    gap: 5,
  },
  recentName: { fontSize: 12.5, fontWeight: '500', color: colors.text },
  recentBest: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '48%',
    flexGrow: 1,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    gap: 6,
  },
  tileEmpty: { backgroundColor: colors.inset },
  tileName: { fontSize: 14, fontWeight: '500', color: colors.text },
  tileNameEmpty: { color: colors.textSecondary },
  // The count is the tile's whole point, so it gets the weight.
  tileCountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  tileCount: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  tileCountEmpty: { color: colors.neutral700 },
  tileUnit: { ...typography.caption, fontSize: 10, color: colors.textMuted },
});
