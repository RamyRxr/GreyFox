import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BarbellIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, Button, DeleteGroupNotice, DetailHero, EmptyState, ExerciseFormHost, Field,
  LibraryExerciseCard, PanelCard, PinnedGroups, Screen, ScreenHeader, SectionDivider,
  useSheet,
} from '@/components';
import {
  useBestSets, useDeleteMuscleGroup, useExerciseThumbnails, useExercisesByGroup,
  useGymActions, useHeaviestLoads, useMuscleGroups, useRenameMuscleGroup,
} from '@/features/gym';
import { useTogglePin } from '@/features/pins';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

/**
 * `exercise-list` — the exercises filed under one muscle group.
 *
 * Each exercise is the same card you pick exercises from, carrying the two
 * records you arrive wanting — the heaviest load and the best set — with the
 * pinned ones in a half of their own above a rule. See `LibraryExerciseCard`.
 *
 * The edit toggle turns the whole list into an editable one rather than
 * putting a pencil on every row permanently — browsing is the common case and
 * should stay uncluttered.
 */
export default function ExerciseListScreen() {
  const styles = useStyles();
  const t = useStrings();
  const words = t.gym;

  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const [editing, setEditing] = useState(false);
  /*
    The name while it is being retyped.

    Held here rather than written on every keystroke, because this edit has a
    Discard next to it and "discard" has to mean something. Every other change
    on this screen — a pin, an archive — commits as it is made and is
    individually reversible; a half-typed name is not, so the name is the one
    thing that waits for Save.
  */
  const [draftName, setDraftName] = useState('');
  /* Whether the delete question is up. See `deleteMuscleGroup`. */
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  /*
    Adding and editing both happen in a window now, rather than pushing a route
    that was itself only a full-screen wrapper around this same form.

    `opens` remounts it per open so a draft abandoned last time does not
    reappear, and its subject — an exercise id, or null — decides edit from create.
  */
  const form = useSheet<string | null>();

  const group = useMuscleGroups().find((item) => item.id === groupId);
  const list = useExercisesByGroup(groupId ?? '');
  const bestSets = useBestSets();
  const heaviestLoads = useHeaviestLoads();
  const thumbnails = useExerciseThumbnails();
  const { archiveExercise } = useGymActions();
  const togglePin = useTogglePin();
  const renameMuscleGroup = useRenameMuscleGroup();
  const deleteMuscleGroup = useDeleteMuscleGroup();

  return (
    <>
    <Screen>
      {/*
        The header names the kind of screen; the group names itself in the
        body, where it has room to wrap. See `DetailHero`.

        Edit lives up here rather than on the panel below. It governs more
        than the list now — the group's own name is editable under it — and a
        control that changes the whole screen belongs in the bar that names
        the whole screen.
      */}
      <ScreenHeader
        variant="page"
        title={words.group.title}
        subtitle={t.tabs.gym}
        control={
          /*
            Two controls in the slot that takes one, and the order matters.

            Delete sits to the *left* of edit because the right-hand position
            is the one a thumb reaches without looking, and that should be
            the reversible action. The destructive one is a deliberate reach
            and then a confirmation on top of that.
          */
          <View style={styles.controls}>
            <Pressable
              style={styles.remove}
              onPress={() => setConfirmingDelete(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={words.deleteGroup(group?.name)}
            >
              <TrashIcon size={16} color={colors.warm} />
            </Pressable>

            <Pressable
              style={[styles.edit, editing && styles.editOn]}
              onPress={() => {
                setDraftName(group?.name ?? '');
                setEditing((value) => !value);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityState={{ expanded: editing }}
              accessibilityLabel={editing ? words.doneEditing : words.group.editThis}
            >
              <PencilSimpleIcon
                size={16}
                color={editing ? colors.onAccent : colors.accent}
              />
            </Pressable>
          </View>
        }
      />

      {editing ? (
        /*
          The name becomes the field it names. A separate "rename" row would
          put the old name and the new one on screen at once, which is two
          answers to one question.
        */
        <Field
          label={words.group.groupName}
          size="title"
          value={draftName}
          onChangeText={setDraftName}
          placeholder={group?.name ?? words.group.namePlaceholder}
        />
      ) : (
        /*
          Centred, because the group *is* this page.

          `DetailHero` defaults to left, which is right when the name is a
          heading over a list of other things. Here the list underneath is
          the group's own contents rather than a separate subject, so the
          name and its count read as the page's identity and sit in the
          middle — matching the header bar directly above them.
        */
        <DetailHero
          align="center"
          name={group?.name ?? words.exercises}
          meta={words.group.meta(list.length)}
        />
      )}

      <SectionDivider
        label={words.exercises}
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={list.length > 0 ? String(list.length) : undefined}
      />

      {/*
        The rule above already counts them, so the panel says what the control
        under it does instead of repeating the word "Exercises" twice running.
      */}
      <PanelCard
        title={words.group.library}
        subtitle={words.group.librarySub}
        editing={editing}
      >
        {list.length === 0 ? (
          <EmptyState
            icon={<BarbellIcon size={28} color={colors.textFaint} />}
            title={words.group.emptyTitle}
            hint={words.group.emptyHint}
          />
        ) : (
          <PinnedGroups
            kind="exercise"
            items={list}
            pinnedLabel={words.group.pinned}
            restLabel={words.group.allExercises}
            restIcon={<BarbellIcon size={13} color={colors.textSecondary} />}
            pinnedEmpty={words.group.pinnedEmpty}
            restEmpty={words.group.restEmpty}
            renderItem={(exercise, isPinned) => (
              <LibraryExerciseCard
                exercise={exercise}
                thumbUri={thumbnails[exercise.id]}
                heaviestKg={heaviestLoads[exercise.id]}
                best={bestSets[exercise.id]}
                editing={editing}
                pinned={isPinned}
                onOpen={() => router.push(`/gym/exercise/${exercise.id}`)}
                onTogglePin={() => togglePin('exercise', exercise.id)}
                onEdit={() => form.show(exercise.id)}
                onArchive={() => archiveExercise(exercise.id)}
              />
            )}
          />
        )}
      </PanelCard>

      <AddButton label={words.addExercise} onPress={() => form.show(null)} />

      <ExerciseFormHost
        key={`exercise-form-${form.opens}`}
        visible={form.open}
        exerciseId={form.subject}
        initialGroupId={groupId}
        onClose={() => form.hide()}
      />

      {editing ? (
        <>
          {/*
            Save commits the name and nothing else, because nothing else is
            waiting: pins and archives already happened, and each is undone
            the same way it was done. Discard is honest about that — it puts
            the name back and leaves, rather than pretending to roll back
            changes that were never held.
          */}
          <View style={styles.footer}>
            <Button
              variant="secondary"
              label={words.group.discard}
              onPress={() => { setDraftName(group?.name ?? ''); setEditing(false); }}
              style={styles.footerAction}
            />
            <Button
              label={t.common.save}
              onPress={() => {
                if (groupId && draftName.trim().length > 0) {
                  renameMuscleGroup(groupId, draftName);
                }
                setEditing(false);
              }}
              style={styles.footerAction}
            />
          </View>

          <Text style={styles.note}>{words.group.note}</Text>
        </>
      ) : null}
    </Screen>

    {/*
      Leaves the page as well as deleting, because the page is the group.

      Staying would leave a screen whose subject no longer exists, showing
      an empty library under a name read from a row that is gone.
    */}
    <DeleteGroupNotice
      groupName={confirmingDelete ? group?.name ?? words.thisGroup : null}
      onConfirm={() => {
        if (groupId) deleteMuscleGroup(groupId);
        setConfirmingDelete(false);
        router.back();
      }}
      onDismiss={() => setConfirmingDelete(false)}
    />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  /* In the header bar, and filled while the screen is in edit mode. */
  edit: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
  editOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  controls: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  /* The app's destructive shape: recessed, warm-edged, never a filled block. */
  remove: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.warm + '44',
  },

  footer: { flexDirection: 'row', gap: t.spacing.sm },
  footerAction: { flex: 1 },
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
