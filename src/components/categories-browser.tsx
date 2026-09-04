import { useState, useMemo } from 'react';
import {
  Pressable, StyleSheet, Text, View, ScrollView, Modal, FlatList,
} from 'react-native';
import { CaretLeftIcon, CaretUpIcon, CaretDownIcon } from 'phosphor-react-native';
import { useRouter } from 'expo-router';

import { SearchField } from './search-field';
import { useExercisesByGroup, useMuscleGroups, useMoveMuscleGroup, useExerciseCounts } from '@/features/gym';
import { colors, radius, spacing, typography } from '@/theme';
import type { MuscleGroup } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function CategoriesBrowser({ visible, onClose }: Props) {
  const groups = useMuscleGroups();
  const counts = useExerciseCounts();
  const move = useMoveMuscleGroup();
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const selectedGroup = selectedGroupId ? groups.find((g) => g.id === selectedGroupId) : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {!selectedGroup ? (
          <CategoriesList
            groups={groups}
            counts={counts}
            onSelectGroup={setSelectedGroupId}
            onMove={move}
            onClose={onClose}
          />
        ) : (
          <ExercisesInCategory
            group={selectedGroup}
            onBack={() => setSelectedGroupId(null)}
          />
        )}
      </View>
    </Modal>
  );
}

interface CategoriesListProps {
  groups: MuscleGroup[];
  counts: Record<string, number>;
  onSelectGroup: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onClose: () => void;
}

function CategoriesList({
  groups, counts, onSelectGroup, onMove, onClose,
}: CategoriesListProps) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>Muscle Groups</Text>
        <Pressable onPress={onClose} hitSlop={10}>
          <Text style={styles.closeBtn}>✕</Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.gridContainer}>
          {groups.map((group, index) => (
            <View key={group.id} style={[styles.gridItem, (groups.length % 2 !== 0 && index === groups.length - 1) && styles.fullWidth]}>
              <Pressable
                style={styles.categoryCard}
                onPress={() => onSelectGroup(group.id)}
              >
                <View style={styles.cardImage} />
                <View style={styles.cardContent}>
                  <Text style={styles.categoryName}>{group.name}</Text>
                  <Text style={styles.exerciseCount}>{counts[group.id] ?? 0} exercises</Text>
                </View>
                <View style={styles.cardArrows}>
                  <Pressable
                    onPress={() => onMove(group.id, -1)}
                    disabled={index === 0}
                    hitSlop={8}
                    style={[styles.arrowBtn, index === 0 && styles.arrowBtnDisabled]}
                  >
                    <CaretUpIcon size={12} color={index === 0 ? colors.textMuted : colors.text} />
                  </Pressable>
                  <Pressable
                    onPress={() => onMove(group.id, 1)}
                    disabled={index === groups.length - 1}
                    hitSlop={8}
                    style={[styles.arrowBtn, index === groups.length - 1 && styles.arrowBtnDisabled]}
                  >
                    <CaretDownIcon size={12} color={index === groups.length - 1 ? colors.textMuted : colors.text} />
                  </Pressable>
                </View>
              </Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

interface ExercisesInCategoryProps {
  group: MuscleGroup;
  onBack: () => void;
}

function ExercisesInCategory({ group, onBack }: ExercisesInCategoryProps) {
  const router = useRouter();
  const exercises = useExercisesByGroup(group.id);
  const [searchText, setSearchText] = useState('');

  const filtered = useMemo(
    () => exercises.filter((e) => e.name.toLowerCase().includes(searchText.toLowerCase())),
    [exercises, searchText],
  );

  const handleExerciseTap = (exerciseId: string) => {
    onBack();
    router.push(`/gym/exercise/${exerciseId}`);
  };

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={10}>
          <CaretLeftIcon size={24} color={colors.text} weight="bold" />
        </Pressable>
        <View style={styles.headerTitle}>
          <Text style={styles.title}>{group.name}</Text>
          <Text style={styles.subtitle}>{exercises.length} exercises</Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <SearchField value={searchText} onChangeText={setSearchText} placeholder="Search exercises..." />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable
            style={styles.exerciseItem}
            onPress={() => handleExerciseTap(item.id)}
          >
            <View style={styles.exerciseImage} />
            <View style={styles.exerciseInfo}>
              <Text style={styles.exerciseName}>{item.name}</Text>
              <Text style={styles.exerciseEquipment}>{item.equipment || 'No equipment'}</Text>
            </View>
          </Pressable>
        )}
        contentContainerStyle={styles.listContent}
        scrollEnabled={false}
      />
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
  headerTitle: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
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
  gridContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  gridItem: {
    width: '48%',
  },
  fullWidth: {
    width: '100%',
  },
  categoryCard: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  cardImage: {
    height: 100,
    backgroundColor: colors.accentMuted,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  cardContent: {
    marginBottom: spacing.md,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  exerciseCount: {
    fontSize: 12,
    color: colors.textMuted,
  },
  cardArrows: {
    flexDirection: 'row',
    gap: 4,
  },
  arrowBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowBtnDisabled: {
    opacity: 0.3,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  exerciseItem: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  exerciseImage: {
    width: 60,
    height: 60,
    backgroundColor: colors.accentMuted,
    borderRadius: radius.md,
  },
  exerciseInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  exerciseName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  exerciseEquipment: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
