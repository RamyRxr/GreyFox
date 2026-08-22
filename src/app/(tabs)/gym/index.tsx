import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { useExerciseCounts, useExercises, useMuscleGroups, useWorkoutTemplates } from '@/features/gym';
import { useStreak } from '@/features/settings';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * `muscle-groups` — the entry point to the exercise library.
 *
 * The Gym tab is a *catalogue*: it says which exercises exist, never what was
 * done today. Logging lives in the Today tab, which keeps every write path in
 * one place.
 *
 * The seven groups are a closed list — reorderable and renameable from
 * `settings-gym`, but not extendable.
 */
export default function MuscleGroupsScreen() {
  const router = useRouter();
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const exercises = useExercises();
  const templates = useWorkoutTemplates();
  const streak = useStreak();

  return (
    <Screen>
      <ScreenHeader
        kicker={`${exercises.length} exercises · ${groups.length} groups`}
        title="Gym"
        streak={streak}
      />

      <View style={styles.grid}>
        {groups.map((group) => {
          const count = counts[group.id] ?? 0;
          return (
            <Pressable
              key={group.id}
              style={styles.tile}
              onPress={() => router.push(`/gym/group/${group.id}`)}
              accessibilityRole="button"
            >
              <Text style={styles.tileName}>{group.name}</Text>
              <Text style={styles.tileCount}>
                {count === 0 ? 'No exercises' : `${count} exercise${count === 1 ? '' : 's'}`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Card>
        <CardLabel>Library</CardLabel>
        <Row label="New exercise" accent onPress={() => router.push('/gym/exercise/new')} />
        <Row
          label="Workout templates"
          value={String(templates.length)}
          onPress={() => router.push('/settings/gym')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: 3,
  },
  tileName: { fontSize: 14, fontWeight: '500', color: colors.text },
  tileCount: { ...typography.caption, color: colors.textMuted },
});
