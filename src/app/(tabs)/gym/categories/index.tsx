import { useState, useMemo } from 'react';
import {
  Pressable, StyleSheet, Text, View, FlatList,
} from 'react-native';
import { CaretLeftIcon, HeartIcon } from 'phosphor-react-native';
import { useRouter } from 'expo-router';

import { SearchField, Screen, ScreenHeader, Card } from '@/components';
import { useMuscleGroups, useExercisesByGroup } from '@/features/gym';
import { colors, radius, spacing, typography } from '@/theme';
import type { MuscleGroup } from '@/types';

export default function CategoriesScreen() {
  const router = useRouter();
  const groups = useMuscleGroups();
  const [searchText, setSearchText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => groups.filter((g) => g.name.toLowerCase().includes(searchText.toLowerCase())),
    [groups, searchText],
  );

  const selected = selectedId ? groups.find((g) => g.id === selectedId) : null;

  if (selected) {
    return (
      <CategoryDetail
        group={selected}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Muscle Groups"
        subtitle={`${groups.length} categories`}
      />

      <View style={styles.searchContainer}>
        <SearchField
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search groups..."
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <Pressable
            style={styles.groupCard}
            onPress={() => setSelectedId(item.id)}
          >
            <Text style={styles.groupName}>{item.name}</Text>
            <CaretLeftIcon size={18} color={colors.accent} style={{ transform: [{ rotate: '180deg' }] }} />
          </Pressable>
        )}
        contentContainerStyle={styles.list}
      />
    </Screen>
  );
}

function CategoryDetail({
  group,
  onBack,
}: {
  group: MuscleGroup;
  onBack: () => void;
}) {
  const exercises = useExercisesByGroup(group.id);
  const [searchText, setSearchText] = useState('');

  const filtered = useMemo(
    () => exercises.filter((e) => e.name.toLowerCase().includes(searchText.toLowerCase())),
    [exercises, searchText],
  );

  return (
    <Screen>
      <View style={styles.detailHeader}>
        <Pressable onPress={onBack} hitSlop={10}>
          <CaretLeftIcon size={22} color={colors.text} weight="bold" />
        </Pressable>
        <Text style={styles.detailTitle}>{group.name}</Text>
        <Text style={styles.exerciseCount}>{exercises.length}</Text>
      </View>

      <View style={styles.searchContainer}>
        <SearchField
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search exercises..."
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.exerciseRow}>
              <View style={styles.exerciseInfo}>
                <Text style={styles.exerciseName}>{item.name}</Text>
                {item.equipment && (
                  <Text style={styles.exerciseEquipment}>{item.equipment}</Text>
                )}
              </View>
              <HeartIcon size={20} color={colors.textMuted} />
            </View>
          </Card>
        )}
        contentContainerStyle={styles.exerciseList}
      />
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
    gap: spacing.md,
  },
  groupCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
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
  detailTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
  },
  exerciseCount: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent,
    backgroundColor: colors.accentMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  exerciseList: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  exerciseEquipment: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
