import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { BarbellIcon, CaretRightIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, Button, CentreNotice, DetailHero, EmptyState, ExerciseFormHost, Field,
  PanelCard, PinButton, PinnedGroups, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import {
  useBestSets, useDeleteMuscleGroup, useExerciseThumbnails, useExercisesByGroup,
  useGymActions, useMuscleGroups, useRenameMuscleGroup,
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
    reappear, and `exerciseId` is what decides create from edit.
  */
  const [form, setForm] = useState<{
    open: boolean; exerciseId: string | null; opens: number;
  }>({ open: false, exerciseId: null, opens: 0 });

  const openForm = (exerciseId: string | null) =>
    setForm((current) => ({ open: true, exerciseId, opens: current.opens + 1 }));

  const group = useMuscleGroups().find((item) => item.id === groupId);
  const list = useExercisesByGroup(groupId ?? '');
  const bestSets = useBestSets();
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
        title="Muscle Group"
        subtitle="Gym"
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
              accessibilityLabel={`Delete ${group?.name ?? 'this group'}`}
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
              accessibilityLabel={editing ? 'Done editing' : 'Edit this group'}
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
          label="Group name"
          size="title"
          value={draftName}
          onChangeText={setDraftName}
          placeholder={group?.name ?? 'Chest'}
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
          name={group?.name ?? 'Exercises'}
          meta={`${list.length} exercise${list.length === 1 ? '' : 's'} in this group`}
        />
      )}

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
                    The record, split in two, because they are two facts.

                    The set is what was done — twelve reps — and the weight is
                    what it was done at. Run together as `12 × 14 kg` they read
                    as one figure and the eye takes the first number as the
                    headline, which is backwards: the weight is what you came
                    to the library to compare. So the reps sit in plain ink as
                    the shape of the set, and the load carries the colour.

                    `weightKg` here is the *load*, not the stored number — a
                    bodyweight set reads `12 reps · 82 kg` rather than the
                    `12 × 0` it used to. See `useLoadResolver`.
                  */}
                  <View style={styles.record}>
                    <Text style={styles.bestSet}>
                      {bestSets[exercise.id]
                        ? `${bestSets[exercise.id].reps} reps`
                        : 'No sets yet'}
                    </Text>
                    {bestSets[exercise.id] && bestSets[exercise.id].weightKg > 0 ? (
                      <Text style={styles.bestWeight}>
                        {formatKg(bestSets[exercise.id].weightKg)}
                      </Text>
                    ) : null}
                  </View>

                  <Pressable
                    style={styles.details}
                    onPress={() => router.push(`/gym/exercise/${exercise.id}`)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`See details for ${exercise.name}`}
                  >
                    <Text style={styles.detailsLabel}>Details</Text>
                    <CaretRightIcon size={12} color={colors.accent} />
                  </Pressable>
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
              label="Discard"
              onPress={() => { setDraftName(group?.name ?? ''); setEditing(false); }}
              style={styles.footerAction}
            />
            <Button
              label="Save"
              onPress={() => {
                if (groupId && draftName.trim().length > 0) {
                  renameMuscleGroup(groupId, draftName);
                }
                setEditing(false);
              }}
              style={styles.footerAction}
            />
          </View>

          <Text style={styles.note}>
            Archiving hides an exercise from the library and from templates.
            Every set you have logged against it stays in your history. Only
            the name waits for Save — pins and archives apply as you make them.
          </Text>
        </>
      ) : null}
    </Screen>

    {/*
      Leaves the page as well as deleting, because the page is the group.

      Staying would leave a screen whose subject no longer exists, showing
      an empty library under a name read from a row that is gone.
    */}
    <CentreNotice
      visible={confirmingDelete}
      title="Delete this group?"
      message={
        `If you delete ${group?.name ?? 'this group'}, every exercise in it `
        + 'goes too — they leave the library and every template. Sets you '
        + 'have already logged against them stay in your history.'
      }
      action="Keep it"
      confirmLabel="Delete group"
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

  /*
    A link, not a button.

    It had a tinted pill and a border, which made it the loudest thing on a
    row whose point is the exercise and its record — three filled shapes
    competing on one line. As accent text it still reads as the way in, and
    the row's own press target is the card behind it.
  */
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  detailsLabel: { ...typography.caption, fontSize: 12, fontWeight: '600', color: t.colors.accent },

  footer: { flexDirection: 'row', gap: t.spacing.sm },
  footerAction: { flex: 1 },
  /*
    Taller, and split by a real rule rather than by the gap between two lines
    of text. A 46pt photo needs room around it, and the extra height is what
    turns a run of rows into separate things rather than a paragraph.
  */
  /*
    Separated by space rather than by a rule.

    A hairline between rows says "these are lines of one table"; a gap says
    "these are cards". With a photo, a name, a record and a button on each
    one, they are cards — the rule was making four pieces of information read
    as one dense block.
  */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    marginHorizontal: t.spacing.md,
    marginBottom: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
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
  /* The two halves of the record, stacked so neither has to be read first. */
  record: { alignItems: 'flex-end', gap: 1 },
  /*
    The shape of the set, in ordinary ink.

    An exercise with no history says so in full ink rather than in a faint
    grey. It is not a disabled row: it is a real exercise you have simply not
    done yet, and greying it out says the opposite.
  */
  bestSet: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  /*
    Red, and specifically the data palette's red rather than `warm`.

    `warm` is the destructive colour — discard, delete — and a personal best
    is the opposite of that; borrowing it would teach the eye that red means
    two contradictory things. Slot 8 of the data palette is a red that carries
    no such promise, and it is already validated against this surface.
  */
  bestWeight: {
    ...typography.value,
    fontSize: 13,
    fontWeight: '700',
    color: t.dataPalette[7],
    fontVariant: ['tabular-nums'],
  },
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
