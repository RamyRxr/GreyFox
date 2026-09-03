import { useState, useMemo } from 'react';
import {
  Pressable, StyleSheet, Text, View, ScrollView, Modal, FlatList,
} from 'react-native';
import { CaretLeftIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import { SearchField } from './search-field';
import { Card } from './card';
import { useWorkoutTemplates, useExercises } from '@/features/gym';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { WorkoutTemplate, Exercise } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function TemplatesBrowser({ visible, onClose }: Props) {
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const [searchText, setSearchText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => templates.filter((t) => t.name.toLowerCase().includes(searchText.toLowerCase())),
    [templates, searchText],
  );

  const selected = selectedId ? templates.find((t) => t.id === selectedId) : null;
  const byId = new Map(exercises.map((e) => [e.id, e]));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {!selected ? (
          <TemplatesList
            templates={filtered}
            searchText={searchText}
            onSearchChange={setSearchText}
            onSelectTemplate={setSelectedId}
            onClose={onClose}
          />
        ) : (
          <TemplateDetailView
            template={selected}
            exercises={byId}
            onBack={() => setSelectedId(null)}
          />
        )}
      </View>
    </Modal>
  );
}

function TemplatesList({
  templates,
  searchText,
  onSearchChange,
  onSelectTemplate,
  onClose,
}: {
  templates: WorkoutTemplate[];
  searchText: string;
  onSearchChange: (text: string) => void;
  onSelectTemplate: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>Workout Templates</Text>
        <Pressable onPress={onClose} hitSlop={10}>
          <Text style={styles.closeBtn}>✕</Text>
        </Pressable>
      </View>

      <View style={styles.searchBox}>
        <SearchField value={searchText} onChangeText={onSearchChange} placeholder="Search..." />
      </View>

      <FlatList
        data={templates}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable
            style={styles.templateItem}
            onPress={() => onSelectTemplate(item.id)}
          >
            <View style={styles.templateContent}>
              <Text style={styles.templateName}>{item.name}</Text>
              {item.description && (
                <Text style={styles.templateDesc} numberOfLines={1}>{item.description}</Text>
              )}
              <View style={styles.badges}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.exerciseIds.length} exercises</Text>
                </View>
                {item.plannedMinutes && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.plannedMinutes} min</Text>
                  </View>
                )}
              </View>
            </View>
            <CaretLeftIcon size={20} color={colors.accent} style={{ transform: [{ rotate: '180deg' }] }} />
          </Pressable>
        )}
        contentContainerStyle={styles.list}
        scrollEnabled
      />
    </View>
  );
}

function TemplateDetailView({
  template,
  exercises,
  onBack,
}: {
  template: WorkoutTemplate;
  exercises: Map<string, Exercise>;
  onBack: () => void;
}) {
  const exerciseList = template.exerciseIds
    .map((id) => exercises.get(id))
    .filter((e): e is Exercise => !!e);

  return (
    <View style={styles.section}>
      <View style={styles.detailHeader}>
        <Pressable onPress={onBack} hitSlop={10}>
          <CaretLeftIcon size={24} color={colors.text} weight="bold" />
        </Pressable>
        <View style={styles.headerTitle}>
          <Text style={styles.detailName}>{template.name}</Text>
          {template.description && (
            <Text style={styles.detailDesc}>{template.description}</Text>
          )}
        </View>
        <PencilSimpleIcon size={20} color={colors.accent} />
      </View>

      <ScrollView style={styles.detailContent} showsVerticalScrollIndicator={false}>
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{exerciseList.length}</Text>
            <Text style={styles.statLabel}>Exercises</Text>
          </View>
          {template.plannedMinutes && (
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{template.plannedMinutes}</Text>
              <Text style={styles.statLabel}>Minutes</Text>
            </View>
          )}
        </View>

        <Text style={styles.sectionTitle}>Exercise Plan</Text>
        <View style={styles.exerciseList}>
          {exerciseList.map((exercise, index) => (
            <View key={exercise.id} style={styles.exerciseCard}>
              <View style={styles.exerciseNumber}>
                <Text style={styles.exerciseNumberText}>{index + 1}</Text>
              </View>
              <View style={styles.exerciseInfo}>
                <Text style={styles.exerciseName}>{exercise.name}</Text>
                {exercise.equipment && (
                  <Text style={styles.exerciseEquipment}>{exercise.equipment}</Text>
                )}
                {exercise.description && (
                  <Text style={styles.exerciseNote} numberOfLines={2}>{exercise.description}</Text>
                )}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  section: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  closeBtn: {
    fontSize: 24,
    color: colors.textMuted,
    fontWeight: '600',
  },
  searchBox: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  templateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  templateContent: {
    flex: 1,
    minWidth: 0,
  },
  templateName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  templateDesc: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 6,
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: colors.accentMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.accent,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
  },
  detailName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  detailDesc: {
    fontSize: 12,
    color: colors.textMuted,
  },
  detailContent: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.lg,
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
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  exerciseList: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  exerciseCard: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  exerciseNumber: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseNumberText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.accent,
  },
  exerciseInfo: {
    flex: 1,
    minWidth: 0,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  exerciseEquipment: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 2,
  },
  exerciseNote: {
    fontSize: 11,
    color: colors.textFaint,
    fontStyle: 'italic',
  },
});
