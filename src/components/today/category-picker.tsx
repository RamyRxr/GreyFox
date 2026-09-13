import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CaretRightIcon, PlusIcon, XIcon } from 'phosphor-react-native';

import { NameDialog } from '../ui/name-dialog';
import { colors, radius, spacing, typography } from '@/theme';
import type { MuscleGroup } from '@/types';

interface Props {
  visible: boolean;
  groups: MuscleGroup[];
  /** Exercise counts, so a group can say how full it is. */
  counts: Record<string, number>;
  onCancel: () => void;
  onPick: (groupId: string) => void;
  onAddGroup: (name: string) => void;
}

/**
 * "Which category?" — asked before creating an exercise.
 *
 * The new-exercise form used to default to whichever group happened to be
 * first and bury the real choice among five other fields. Asking up front
 * makes the answer deliberate, and it is the natural place to offer a new
 * category, since "none of these fit" is exactly the thought you have while
 * looking at the list.
 */
export function CategoryPicker({
  visible, groups, counts, onCancel, onPick, onAddGroup,
}: Props) {
  const [adding, setAdding] = useState(false);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Pressable
            onPress={onCancel}
            hitSlop={10}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <XIcon size={17} color={colors.neutral300} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Which category?</Text>
            <Text style={styles.subtitle}>Where the new exercise is filed</Text>
          </View>
          <View style={styles.close} />
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {groups.map((group) => (
            <Pressable
              key={group.id}
              style={styles.row}
              onPress={() => onPick(group.id)}
              accessibilityRole="button"
            >
              <View style={styles.rowText}>
                <Text style={styles.rowName}>{group.name}</Text>
                <Text style={styles.rowCount}>
                  {(counts[group.id] ?? 0) === 0
                    ? 'No exercises yet'
                    : `${counts[group.id]} exercise${counts[group.id] === 1 ? '' : 's'}`}
                </Text>
              </View>
              <CaretRightIcon size={15} color={colors.textFaint} />
            </Pressable>
          ))}

          <Pressable
            style={styles.add}
            onPress={() => setAdding(true)}
            accessibilityRole="button"
          >
            <PlusIcon size={14} color={colors.accent} />
            <Text style={styles.addLabel}>New category</Text>
          </Pressable>
        </ScrollView>

        <NameDialog
          visible={adding}
          title="New category"
          label="Name"
          placeholder="Calves"
          onCancel={() => setAdding(false)}
          onSubmit={(name) => {
            onAddGroup(name);
            setAdding(false);
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg, paddingTop: spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  close: {
    width: 32, height: 32, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerText: { alignItems: 'center', gap: 1 },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  rowText: { flex: 1, gap: 2 },
  rowName: { ...typography.row, fontWeight: '500', color: colors.text },
  rowCount: { ...typography.caption, color: colors.textMuted },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
  },
  addLabel: { ...typography.row, color: colors.accent },
});
