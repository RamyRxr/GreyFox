import { useEffect, useMemo, useState } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { CaretRightIcon, CheckIcon, MagnifyingGlassIcon } from 'phosphor-react-native';

import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { colors, radius, spacing, typography } from '@/theme';
import type { Exercise, MuscleGroup } from '@/types';

interface Props {
  visible: boolean;
  exercises: Exercise[];
  groups: MuscleGroup[];
  /** Already in the workout or template — shown as taken, not offered. */
  excludeIds?: string[];
  onCancel: () => void;
  onConfirm: (ids: string[]) => void;
  /** Opens the exercise's own page, so it can be read before adding. */
  onOpenExercise: (id: string) => void;
}

/**
 * Pick exercises from the library — several at once.
 *
 * The old flow committed on the first tap and closed, so building a six-exercise
 * session meant six round trips through the same list. Selection is now held
 * until confirmed, which is also what makes the count on the button possible:
 * you can see what you are about to add before you add it.
 *
 * Grouped by muscle group, because that is how the library is organised and
 * how people think about picking ("something for chest").
 */
export function ExercisePicker({
  visible, exercises, groups, excludeIds = [], onCancel, onConfirm, onOpenExercise,
}: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  // Clear on open, so a cancelled selection does not reappear next time.
  useEffect(() => {
    if (visible) {
      setSelected([]);
      setQuery('');
    }
  }, [visible]);

  const available = useMemo(() => {
    const taken = new Set(excludeIds);
    const term = query.trim().toLowerCase();
    return exercises.filter(
      (exercise) =>
        !taken.has(exercise.id) &&
        (term === '' || exercise.name.toLowerCase().includes(term)),
    );
  }, [exercises, excludeIds, query]);

  const byGroup = useMemo(
    () =>
      groups
        .map((group) => ({
          group,
          items: available.filter((exercise) => exercise.muscleGroupId === group.id),
        }))
        .filter((section) => section.items.length > 0),
    [groups, available],
  );

  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      // `transparent` for the same reason as SheetFrame — see the note there.
      transparent
      hardwareAccelerated
      onRequestClose={onCancel}
    >
      <View style={styles.sheet}>
        {/*
          A grabber instead of a close button. A sheet that can be swiped away
          or dismissed with the system back gesture does not need a control in
          the corner competing with the title, and the bar says "this slides"
          without any words.
        */}
        <Pressable
          onPress={onCancel}
          style={styles.grabberArea}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <View style={styles.grabber} />
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.title}>Add exercises</Text>
          <Text style={styles.subtitle}>Tap a name to read it first</Text>
        </View>

        <View style={styles.searchWrap}>
          <View style={styles.search}>
            <MagnifyingGlassIcon size={15} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search exercises"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Search exercises"
            />
          </View>
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listBody}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {byGroup.length === 0 ? (
            <EmptyState
              title={query ? 'Nothing matches' : 'Nothing left to add'}
              hint={
                query
                  ? 'Try a different search.'
                  : 'Every exercise in your library is already here.'
              }
            />
          ) : (
            byGroup.map(({ group, items }) => (
              <View key={group.id} style={styles.section}>
                <Text style={styles.sectionLabel}>{group.name.toUpperCase()}</Text>
                {items.map((exercise) => {
                  const on = selected.includes(exercise.id);
                  return (
                    <View key={exercise.id} style={[styles.row, on && styles.rowOn]}>
                      {/*
                        Two targets in one row: the box on the left selects, the
                        rest opens. Selecting and reading are different
                        intentions and were fighting over the same tap.
                      */}
                      <Pressable
                        onPress={() => toggle(exercise.id)}
                        hitSlop={8}
                        style={styles.checkTarget}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={`Select ${exercise.name}`}
                      >
                        <View style={[styles.check, on && styles.checkOn]}>
                          {on ? (
                            <CheckIcon size={12} color={colors.onAccent} weight="bold" />
                          ) : null}
                        </View>
                      </Pressable>

                      <Pressable
                        style={styles.rowText}
                        onPress={() => onOpenExercise(exercise.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${exercise.name}`}
                      >
                        <Text style={styles.rowName}>{exercise.name}</Text>
                        {exercise.equipment ? (
                          <Text style={styles.rowSub}>{exercise.equipment}</Text>
                        ) : null}
                      </Pressable>

                      <CaretRightIcon size={14} color={colors.textFaint} />
                    </View>
                  );
                })}
              </View>
            ))
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Button
            label={
              selected.length === 0
                ? 'Select some exercises'
                : `Add ${selected.length} exercise${selected.length === 1 ? '' : 's'}`
            }
            onPress={() => selected.length > 0 && onConfirm(selected)}
            style={selected.length === 0 ? styles.disabled : undefined}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg },
  grabberArea: { alignItems: 'center', paddingTop: spacing.md, paddingBottom: spacing.sm },
  grabber: {
    width: 44,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.neutral700,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    gap: 2,
  },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  searchWrap: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  searchInput: { flex: 1, paddingVertical: 11, ...typography.value, color: colors.text },
  list: { flex: 1 },
  listBody: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  section: { gap: 6 },
  sectionLabel: { ...typography.cardLabel, color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  check: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: colors.neutral700,
    alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkTarget: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 1, paddingVertical: 4 },
  rowName: { ...typography.row, color: colors.text },
  rowSub: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  disabled: { opacity: 0.4 },
});
