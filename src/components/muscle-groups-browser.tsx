import { useState, useMemo } from 'react';
import {
  Pressable, StyleSheet, Text, View, ScrollView, Modal, Image, Animated,
} from 'react-native';
import {
  CaretLeftIcon, XIcon, PencilSimpleIcon, TrashIcon, HeartIcon, HeartBreakIcon,
} from 'phosphor-react-native';

import { SearchField } from './search-field';
import { Card } from './card';
import { PinButton } from './pin-button';
import { useMuscleGroups, useExercisesByGroup } from '@/features/gym';
import { useTogglePin } from '@/features/pins';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { MuscleGroup, Exercise } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function MuscleGroupsBrowser({ visible, onClose }: Props) {
  const groups = useMuscleGroups();
  const [searchText, setSearchText] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const handleBack = () => {
    setSelectedGroupId(null);
    setSearchText('');
  };

  const handleClose = () => {
    handleBack();
    onClose();
  };

  const selectedGroup = selectedGroupId
    ? groups.find((g) => g.id === selectedGroupId)
    : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {!selectedGroup ? (
            <GroupsList
              groups={groups}
              searchText={searchText}
              onSearchChange={setSearchText}
              onSelectGroup={setSelectedGroupId}
              onClose={handleClose}
            />
          ) : (
            <GroupDetail
              group={selectedGroup}
              searchText={searchText}
              onSearchChange={setSearchText}
              onBack={handleBack}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

interface ListProps {
  groups: MuscleGroup[];
  searchText: string;
  onSearchChange: (text: string) => void;
  onSelectGroup: (id: string) => void;
  onClose: () => void;
}

function GroupsList({
  groups, searchText, onSearchChange, onSelectGroup, onClose,
}: ListProps) {
  const filtered = useMemo(
    () => groups.filter((g) => g.name.toLowerCase().includes(searchText.toLowerCase())),
    [groups, searchText],
  );

  return (
    <View style={styles.listContainer}>
      <View style={styles.header}>
        <Text style={styles.title}>Muscle Groups</Text>
        <Pressable onPress={onClose} hitSlop={10}>
          <XIcon size={20} color={colors.text} />
        </Pressable>
      </View>

      <SearchField value={searchText} onChangeText={onSearchChange} placeholder="Search groups..." />

      <ScrollView style={styles.groupsList} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No groups found</Text>
          </View>
        ) : (
          filtered.map((group) => (
            <Pressable
              key={group.id}
              onPress={() => onSelectGroup(group.id)}
              style={styles.groupRow}
            >
              <Text style={styles.groupName}>{group.name}</Text>
              <CaretLeftIcon size={16} color={colors.textMuted} style={{ transform: [{ rotate: '180deg' }] }} />
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

interface DetailProps {
  group: MuscleGroup;
  searchText: string;
  onSearchChange: (text: string) => void;
  onBack: () => void;
}

function GroupDetail({
  group, searchText, onSearchChange, onBack,
}: DetailProps) {
  const exercises = useExercisesByGroup(group.id);
  const togglePin = useTogglePin();
  const [editing, setEditing] = useState(false);

  const filtered = useMemo(
    () => exercises.filter((ex) => ex.name.toLowerCase().includes(searchText.toLowerCase())),
    [exercises, searchText],
  );

  return (
    <View style={styles.detailContainer}>
      <View style={styles.detailHeader}>
        <View style={styles.titleRow}>
          <Pressable onPress={onBack} hitSlop={10}>
            <CaretLeftIcon size={20} color={colors.text} />
          </Pressable>
          <Text style={styles.detailTitle}>{group.name}</Text>
        </View>
        <Pressable onPress={() => setEditing(!editing)} hitSlop={10}>
          <PencilSimpleIcon size={20} color={colors.accent} />
        </Pressable>
      </View>

      <SearchField value={searchText} onChangeText={onSearchChange} placeholder="Search exercises..." />

      <ScrollView style={styles.exercisesList} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {searchText ? 'No exercises found' : 'No exercises in this group'}
            </Text>
          </View>
        ) : (
          filtered.map((exercise) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              editing={editing}
              onPin={() => togglePin('exercise', exercise.id)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

interface ExerciseCardProps {
  exercise: Exercise;
  editing: boolean;
  onPin: () => void;
}

function ExerciseCard({ exercise, editing, onPin }: ExerciseCardProps) {
  const [pinned, setPinned] = useState(false);

  const handlePin = () => {
    setPinned(!pinned);
    onPin();
  };

  return (
    <View style={styles.exerciseCard}>
      <Card>
        <View style={styles.cardContent}>
          <View style={styles.exerciseInfo}>
            <Text style={styles.exerciseName}>{exercise.name}</Text>
            {exercise.equipment ? (
              <Text style={styles.exerciseEquipment}>{exercise.equipment}</Text>
            ) : null}
            {exercise.description ? (
              <Text style={styles.exerciseDesc} numberOfLines={2}>{exercise.description}</Text>
            ) : null}
          </View>

          <View style={styles.cardActions}>
            {editing ? (
              <>
                <Pressable
                  onPress={handlePin}
                  hitSlop={10}
                  style={styles.actionButton}
                >
                  {pinned ? (
                    <HeartBreakIcon size={16} color={colors.warm} weight="fill" />
                  ) : (
                    <HeartIcon size={16} color={colors.textMuted} />
                  )}
                </Pressable>
                <Pressable
                  hitSlop={10}
                  style={styles.actionButton}
                >
                  <TrashIcon size={16} color={colors.warm} />
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={handlePin}
                hitSlop={10}
                style={styles.actionButton}
              >
                {pinned ? (
                  <HeartIcon size={16} color={colors.warm} weight="fill" />
                ) : (
                  <HeartIcon size={16} color={colors.textMuted} />
                )}
              </Pressable>
            )}
          </View>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    flex: 1,
    maxHeight: '90%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  listContainer: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  groupsList: {
    flex: 1,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  detailContainer: {
    flex: 1,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  exercisesList: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  exerciseCard: {
    marginBottom: spacing.md,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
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
    marginBottom: 4,
  },
  exerciseDesc: {
    fontSize: 12,
    color: colors.textFaint,
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  actionButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
});
