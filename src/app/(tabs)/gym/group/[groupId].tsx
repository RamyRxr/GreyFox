import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CaretRightIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, DetailHero, EmptyState, ExerciseFormHost, PanelCard, PinButton,
  PinnedGroups, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import {
  useBestWeights, useExercisesByGroup, useGymActions, useMuscleGroups,
} from '@/features/gym';
import { formatKg } from '@/lib';
import { useTogglePin } from '@/features/pins';
import { colors, spacing, typography } from '@/theme';

/**
 * `exercise-list` — the exercises filed under one muscle group.
 *
 * Each row leads with the one number you arrive wanting: the heaviest set ever
 * logged. Equipment sits underneath, useful without being the headline.
 *
 * The edit toggle turns the whole list into an editable one rather than
 * putting a pencil on every row permanently — browsing is the common case and
 * should stay uncluttered.
 */
export default function ExerciseListScreen() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const [editing, setEditing] = useState(false);

  /*
    Adding and editing both happen in a window now, rather than pushing a route
    that was itself only a full-screen wrapper around this same form.

    `opens` remounts it per open so a draft abandoned last time does not
    reappear, and `exerciseId` is what decides create from edit.
  */
  const [form, setForm] = useState<{
    open: boolean; exerciseId: string | null; opens: number;
  }>({ open: false, exerciseId: null, opens: 0 });

  const openForm = (exerciseId: string | null) =>
    setForm((current) => ({ open: true, exerciseId, opens: current.opens + 1 }));

  const group = useMuscleGroups().find((item) => item.id === groupId);
  const list = useExercisesByGroup(groupId ?? '');
  const best = useBestWeights();
  const { archiveExercise } = useGymActions();
  const togglePin = useTogglePin();

  return (
    <Screen>
      {/* The header names the kind of screen; the group names itself in the
          body, where it has room to wrap. See `DetailHero`. */}
      <ScreenHeader variant="page" title="Muscle group" subtitle="Gym" />

      <DetailHero
        name={group?.name ?? 'Exercises'}
        meta={`${list.length} exercise${list.length === 1 ? '' : 's'} in this group`}
      />

      <SectionDivider
        label="Exercises"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={list.length > 0 ? String(list.length) : undefined}
      />

      {/*
        The rule above already counts them, so the panel says what the control
        under it does instead of repeating the word "Exercises" twice running.
      */}
      <PanelCard
        title="Library"
        subtitle="Edit to pin, rename or archive"
        editing={editing}
        onToggleEdit={list.length > 0 ? () => setEditing((value) => !value) : undefined}
        doneLabel="Save"
      >
        {list.length === 0 ? (
          <EmptyState
            icon={<BarbellIcon size={28} color={colors.textFaint} />}
            title="Nothing here yet"
            hint="Your library starts empty on purpose — add the exercises you actually do."
          />
        ) : (
          <PinnedGroups
            kind="exercise"
            items={list}
            pinnedLabel="Favourites"
            restLabel="All"
            renderItem={(exercise, isPinned) => (
            <View style={styles.row}>
              <Pressable
                style={styles.body}
                onPress={() => router.push(`/gym/exercise/${exercise.id}`)}
                accessibilityRole="button"
              >
                <Text style={styles.name} numberOfLines={1}>{exercise.name}</Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {exercise.equipment ?? 'No equipment'}
                </Text>
              </Pressable>

              {editing ? (
                <View style={styles.actions}>
                  <PinButton
                    pinned={isPinned}
                    label={exercise.name}
                    onPress={() => togglePin('exercise', exercise.id)}
                  />
                  <Pressable
                    onPress={() => openForm(exercise.id)}
                    hitSlop={10}
                    style={styles.action}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${exercise.name}`}
                  >
                    <PencilSimpleIcon size={15} color={colors.accent} />
                  </Pressable>
                  <Pressable
                    onPress={() => archiveExercise(exercise.id)}
                    hitSlop={10}
                    style={styles.action}
                    accessibilityRole="button"
                    accessibilityLabel={`Archive ${exercise.name}`}
                  >
                    <TrashIcon size={15} color={colors.warm} />
                  </Pressable>
                </View>
              ) : (
                <>
                  <Text style={styles.best}>
                    {best[exercise.id] ? formatKg(best[exercise.id]) : '—'}
                  </Text>
                  <CaretRightIcon size={15} color={colors.textFaint} />
                </>
              )}
            </View>
            )}
          />
        )}
      </PanelCard>

      <AddButton label="Add exercise" onPress={() => openForm(null)} />

      <ExerciseFormHost
        key={`exercise-form-${form.opens}`}
        visible={form.open}
        exerciseId={form.exerciseId}
        initialGroupId={groupId}
        onClose={() => setForm((current) => ({ ...current, open: false }))}
      />

      {editing ? (
        <Text style={styles.note}>
          Archiving hides an exercise from the library and from templates. Every
          set you have logged against it stays in your history.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  editToggle: { ...typography.label, color: colors.accent },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...typography.row, color: colors.text },
  sub: { ...typography.caption, color: colors.textMuted },
  best: { ...typography.value, color: colors.gold, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', gap: spacing.xs },
  action: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
