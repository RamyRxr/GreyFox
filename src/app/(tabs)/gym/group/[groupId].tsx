import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CaretRightIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, DetailHero, EmptyState, ExerciseFormHost, PanelCard, PinButton,
  PinnedGroups, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import {
  useBestWeights, useExerciseThumbnails, useExercisesByGroup, useGymActions,
  useMuscleGroups,
} from '@/features/gym';
import { formatKg } from '@/lib';
import { useTogglePin } from '@/features/pins';
import { colors, makeStyles, typography } from '@/theme';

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
  const styles = useStyles();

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
  const thumbnails = useExerciseThumbnails();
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
              {/*
                The photo, before the name.

                A library of twenty text rows is a spreadsheet you read; the
                same twenty with a picture of the setup are a shelf you
                recognise. An exercise without one gets the mark rather than a
                blank, so the column stays a column.
              */}
              <Pressable
                style={styles.body}
                onPress={() => router.push(`/gym/exercise/${exercise.id}`)}
                accessibilityRole="button"
              >
                {thumbnails[exercise.id] ? (
                  <Image
                    source={{ uri: thumbnails[exercise.id] }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <BarbellIcon size={17} color={colors.textFaint} />
                  </View>
                )}
                <View style={styles.text}>
                  <Text style={styles.name} numberOfLines={1}>{exercise.name}</Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {exercise.equipment ?? 'No equipment'}
                  </Text>
                </View>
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
                  {/*
                    A pill rather than loose text: the heaviest set is the one
                    number on the row and it was competing with the equipment
                    line for the same weight of attention.
                  */}
                  <View style={[styles.bestPill, !best[exercise.id] && styles.bestPillEmpty]}>
                    <Text style={[styles.best, !best[exercise.id] && styles.bestEmpty]}>
                      {best[exercise.id] ? formatKg(best[exercise.id]) : '—'}
                    </Text>
                  </View>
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

const useStyles = makeStyles((t) => ({
  editToggle: { ...typography.label, color: t.colors.accent },
  /*
    Taller, and split by a real rule rather than by the gap between two lines
    of text. A 46pt photo needs room around it, and the extra height is what
    turns a run of rows into separate things rather than a paragraph.
  */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  body: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
  },
  thumb: {
    width: 46,
    height: 46,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...typography.row, fontWeight: '500', color: t.colors.text },
  sub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  bestPill: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.goldMuted,
  },
  bestPillEmpty: { backgroundColor: t.colors.inset },
  best: {
    ...typography.value,
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.gold,
    fontVariant: ['tabular-nums'],
  },
  bestEmpty: { color: t.colors.textFaint },
  actions: { flexDirection: 'row', gap: t.spacing.xs },
  action: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
