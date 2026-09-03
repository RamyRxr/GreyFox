import { useState, useMemo } from 'react';
import {
  Pressable, StyleSheet, Text, View, ScrollView, FlatList,
} from 'react-native';
import { CaretLeftIcon, PencilSimpleIcon } from 'phosphor-react-native';
import { useRouter } from 'expo-router';

import { SearchField, Screen, ScreenHeader, Card } from '@/components';
import { useWorkoutTemplates } from '@/features/gym';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { WorkoutTemplate } from '@/types';

export default function TemplatesScreen() {
  const router = useRouter();
  const templates = useWorkoutTemplates();
  const [searchText, setSearchText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => templates.filter((t) => t.name.toLowerCase().includes(searchText.toLowerCase())),
    [templates, searchText],
  );

  const selected = selectedId ? templates.find((t) => t.id === selectedId) : null;

  if (selected) {
    return (
      <TemplateDetail
        template={selected}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Workout Templates"
        subtitle={`${templates.length} saved`}
      />

      <View style={styles.searchContainer}>
        <SearchField
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search templates..."
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <Pressable
            style={styles.templateCard}
            onPress={() => setSelectedId(item.id)}
          >
            <View style={styles.templateHeader}>
              <View style={styles.templateInfo}>
                <Text style={styles.templateTitle}>{item.name}</Text>
                {item.description ? (
                  <Text style={styles.templateDesc} numberOfLines={1}>{item.description}</Text>
                ) : null}
              </View>
              <CaretLeftIcon size={18} color={colors.accent} style={{ transform: [{ rotate: '180deg' }] }} />
            </View>
            <View style={styles.templateMeta}>
              <Text style={styles.metaTag}>{item.exerciseIds.length} exercises</Text>
              {item.plannedMinutes ? (
                <Text style={styles.metaTag}>{item.plannedMinutes} min</Text>
              ) : null}
            </View>
          </Pressable>
        )}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No templates found</Text>
          </View>
        }
      />
    </Screen>
  );
}

function TemplateDetail({
  template,
  onBack,
}: {
  template: WorkoutTemplate;
  onBack: () => void;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <Screen>
      <View style={styles.detailHeader}>
        <Pressable onPress={onBack} hitSlop={10}>
          <CaretLeftIcon size={22} color={colors.text} weight="bold" />
        </Pressable>
        <Text style={styles.detailTitle}>{template.name}</Text>
        <Pressable onPress={() => setEditing(!editing)} hitSlop={10}>
          <PencilSimpleIcon size={20} color={colors.accent} />
        </Pressable>
      </View>

      <ScrollView style={styles.detailScroll} showsVerticalScrollIndicator={false}>
        <Card>
          {template.description && (
            <Text style={styles.description}>{template.description}</Text>
          )}
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{template.exerciseIds.length}</Text>
              <Text style={styles.statLabel}>Exercises</Text>
            </View>
            {template.plannedMinutes && (
              <View style={styles.stat}>
                <Text style={styles.statValue}>{template.plannedMinutes}</Text>
                <Text style={styles.statLabel}>Minutes</Text>
              </View>
            )}
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Exercise List</Text>
          {template.exerciseIds.length === 0 ? (
            <Text style={styles.emptyText}>No exercises</Text>
          ) : (
            template.exerciseIds.map((_, i) => (
              <View key={i} style={styles.exerciseItem}>
                <Text style={styles.exerciseNumber}>{i + 1}</Text>
                <Text style={styles.exerciseName}>Exercise {i + 1}</Text>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  templateCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  templateInfo: {
    flex: 1,
    minWidth: 0,
  },
  templateTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  templateDesc: {
    fontSize: 13,
    color: colors.textMuted,
  },
  templateMeta: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  metaTag: {
    fontSize: 12,
    backgroundColor: colors.accentMuted,
    color: colors.accent,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: spacing.md,
  },
  detailScroll: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  description: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  stat: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.accent,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  exerciseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  exerciseNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.accent,
    width: 24,
  },
  exerciseName: {
    fontSize: 14,
    color: colors.text,
  },
});
