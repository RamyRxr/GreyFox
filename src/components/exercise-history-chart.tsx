import { useState, useMemo } from 'react';
import {
  StyleSheet, Text, View, Pressable, ScrollView,
} from 'react-native';

import { colors, spacing, typography, radius } from '@/theme';
import type { ExerciseHistoryEntry } from '@/types';

interface Props {
  history: ExerciseHistoryEntry[];
  title?: string;
}

export function ExerciseHistoryChart({ history, title = 'Rep Progress' }: Props) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Group by date
  const groupedByDate = useMemo(() => {
    const grouped: Record<string, ExerciseHistoryEntry[]> = {};
    for (const entry of history.slice(0, 10)) {
      if (!grouped[entry.date]) {
        grouped[entry.date] = [];
      }
      grouped[entry.date].push(entry);
    }
    return grouped;
  }, [history]);

  const dates = Object.keys(groupedByDate).reverse();

  if (dates.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No history data</Text>
      </View>
    );
  }

  const maxReps = Math.max(
    ...history.map((h) => h.reps),
    10,
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chartContent}
      >
        <View style={styles.chart}>
          {dates.map((date) => {
            const entries = groupedByDate[date];
            const isSelected = selectedDate === date;

            return (
              <Pressable
                key={date}
                style={styles.dateColumn}
                onPress={() => setSelectedDate(isSelected ? null : date)}
              >
                <View style={styles.barsContainer}>
                  {entries.map((entry, index) => {
                    const height = (entry.reps / maxReps) * 120;
                    return (
                      <View key={`${entry.date}-${index}`} style={styles.barWrapper}>
                        <View
                          style={[
                            styles.bar,
                            { height },
                            isSelected && styles.barHighlight,
                          ]}
                        />
                        <Text style={styles.repLabel}>{entry.reps}</Text>
                      </View>
                    );
                  })}
                </View>

                <Text style={[styles.dateLabel, isSelected && styles.dateSelected]}>
                  {formatDate(date)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {selectedDate && groupedByDate[selectedDate] && (
        <View style={styles.detailsPanel}>
          <Text style={styles.detailsTitle}>Details for {formatDate(selectedDate)}</Text>
          {groupedByDate[selectedDate].map((entry, index) => (
            <View key={`${selectedDate}-${index}`} style={styles.detailRow}>
              <Text style={styles.detailLabel}>Set {entry.setNumber}</Text>
              <Text style={styles.detailValue}>
                {entry.reps} reps × {entry.weightKg} kg
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 0,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  emptyContainer: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
  },
  chartContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  chart: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-end',
  },
  dateColumn: {
    alignItems: 'center',
    width: 60,
  },
  barsContainer: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'flex-end',
    height: 140,
    marginBottom: spacing.sm,
  },
  barWrapper: {
    alignItems: 'center',
    flex: 1,
  },
  bar: {
    width: '100%',
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    minHeight: 2,
  },
  barHighlight: {
    backgroundColor: colors.success,
  },
  repLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.accent,
    marginTop: 2,
  },
  dateLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  dateSelected: {
    color: colors.accent,
    fontWeight: '700',
  },
  detailsPanel: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  detailsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
    marginBottom: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  detailLabel: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 12,
    color: colors.text,
    fontWeight: '600',
  },
});
