import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon, PencilSimpleIcon } from 'phosphor-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Screen } from '@/components';
import { ExerciseHistoryChart } from '@/components/exercise-history-chart';
import { useExercise, useExerciseHistory, useBestWeight } from '@/features/gym';
import { colors, spacing, typography, radius } from '@/theme';

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const exercise = useExercise(id);
  const history = useExerciseHistory(id);
  const bestWeight = useBestWeight(id);

  if (!exercise) {
    return (
      <Screen>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Exercise not found</Text>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>Go back</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const avgReps = history.length > 0
    ? Math.round(
      (history.reduce((sum, h) => sum + h.reps, 0) / history.length) * 10,
    ) / 10
    : 0;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <CaretLeftIcon size={24} color={colors.text} weight="bold" />
          </Pressable>
          <View style={styles.headerTitle}>
            <Text style={styles.exerciseName}>{exercise.name}</Text>
            {exercise.description && (
              <Text style={styles.exerciseDesc}>{exercise.description}</Text>
            )}
          </View>
          <Pressable onPress={() => router.push(`/gym/exercise/${id}/edit`)} hitSlop={10}>
            <PencilSimpleIcon size={20} color={colors.accent} />
          </Pressable>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{bestWeight}</Text>
            <Text style={styles.statLabel}>Best Weight</Text>
            <Text style={styles.statUnit}>kg</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{avgReps.toFixed(1)}</Text>
            <Text style={styles.statLabel}>Avg Reps</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{history.length}</Text>
            <Text style={styles.statLabel}>Times Done</Text>
          </View>
        </View>

        {/* Equipment & Measurement */}
        <View style={styles.infoCard}>
          {exercise.equipment && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Equipment:</Text>
              <Text style={styles.infoValue}>{exercise.equipment}</Text>
            </View>
          )}
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Measured by:</Text>
            <Text style={styles.infoValue}>
              {exercise.measurementKind === 'bodyweight' ? 'Bodyweight' : 'Weight & Reps'}
            </Text>
          </View>
        </View>

        {/* Description */}
        {exercise.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>How to Perform</Text>
            <Text style={styles.descriptionText}>{exercise.description}</Text>
          </View>
        )}

        {/* Rep Progress Chart */}
        <View style={styles.chartSection}>
          <ExerciseHistoryChart history={history} title="Rep Progress" />
        </View>

        {/* History */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>History</Text>
          {history.length > 0 ? (
            <View style={styles.historyList}>
              {history.map((entry) => (
                <View key={`${entry.date}-${entry.setNumber}`} style={styles.historyItem}>
                  <View style={styles.historyDate}>
                    <Text style={styles.historyDateText}>{entry.date}</Text>
                    <Text style={styles.historySetInfo}>Set {entry.setNumber}</Text>
                  </View>
                  <View style={styles.historyStats}>
                    <Text style={styles.historyReps}>{entry.reps} reps</Text>
                    <Text style={styles.historyWeight}>{entry.weightKg} kg</Text>
                    {entry.weightKg === bestWeight && (
                      <Text style={styles.bestBadge}>🔥 Best</Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>No history yet</Text>
          )}
        </View>

        <View style={styles.spacer} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyText: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  backButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.accentMuted,
    borderRadius: radius.md,
  },
  backButtonText: {
    color: colors.accent,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerTitle: {
    flex: 1,
  },
  exerciseName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  exerciseDesc: {
    fontSize: 12,
    color: colors.textMuted,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.accent,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
    marginBottom: 2,
  },
  statUnit: {
    fontSize: 10,
    color: colors.textFaint,
  },
  infoCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  infoLabel: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    color: colors.text,
    fontWeight: '500',
  },
  section: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  descriptionText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  chartSection: {
    marginBottom: spacing.xl,
  },
  historyList: {
    gap: spacing.md,
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  historyDate: {
    flex: 1,
  },
  historyDateText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  historySetInfo: {
    fontSize: 11,
    color: colors.textMuted,
  },
  historyStats: {
    alignItems: 'flex-end',
    gap: 2,
  },
  historyReps: {
    fontSize: 12,
    color: colors.text,
    fontWeight: '600',
  },
  historyWeight: {
    fontSize: 11,
    color: colors.textMuted,
  },
  bestBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.success,
    marginTop: 2,
  },
  spacer: {
    height: spacing.xl,
  },
});
