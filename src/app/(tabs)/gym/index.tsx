import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, CardLabel, ProgressBar, Row, Screen, ScreenHeader } from '@/components';
import {
  useExerciseCounts, useExercises, useMuscleGroups, useVolumeByGroup, useWorkoutTemplates,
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
 * The volume bar on each tile is the one exception to "catalogue only" — it is
 * read-only, and it is what turns a directory into something that shows which
 * groups are being neglected.
 */
export default function MuscleGroupsScreen() {
  const router = useRouter();
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const volume = useVolumeByGroup();
  const exercises = useExercises();
  const templates = useWorkoutTemplates();
  const streak = useStreak();

  const peak = Math.max(1, ...Object.values(volume));
  const worked = Object.keys(volume).length;

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        kicker={`${exercises.length} exercises · ${groups.length} groups`}
        title="Gym"
        streak={streak}
      />

      <View style={styles.grid}>
        {groups.map((group) => {
          const count = counts[group.id] ?? 0;
          const kg = volume[group.id] ?? 0;
          return (
            <Pressable
              key={group.id}
              style={styles.tile}
              onPress={() => router.push(`/gym/group/${group.id}`)}
              accessibilityRole="button"
              accessibilityLabel={
                `${group.name}, ${count} exercises` + (kg > 0 ? `, ${Math.round(kg)} kilograms today` : '')
              }
            >
              <Text style={styles.tileName}>{group.name}</Text>
              <Text style={styles.tileCount}>
                {count === 0 ? 'No exercises' : `${count} exercise${count === 1 ? '' : 's'}`}
              </Text>
              <View style={styles.tileBar}>
                <ProgressBar progress={kg / peak} height={3} />
              </View>
              <Text style={[styles.tileVolume, kg === 0 && styles.tileVolumeIdle]}>
                {kg > 0 ? formatKg(kg) : 'not worked today'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {worked > 0 ? (
        <Text style={styles.note}>
          Bars show today's volume per group. They fill out across the week once
          sessions are saved.
        </Text>
      ) : null}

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
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: 3,
  },
  tileName: { fontSize: 14, fontWeight: '500', color: colors.text },
  tileCount: { ...typography.caption, color: colors.textMuted },
  tileBar: { marginTop: 6 },
  tileVolume: {
    ...typography.caption,
    fontSize: 10,
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  tileVolumeIdle: { color: colors.textFaint },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
