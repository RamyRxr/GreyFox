import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import {
  BarbellIcon, ImagesIcon, LinkSimpleIcon, PlusIcon, ReadCvLogoIcon, RulerIcon,
  SquaresFourIcon, XIcon,
} from 'phosphor-react-native';

import { AddButton, Button } from '../ui/button';
import { Chip, ChipRow } from '../ui/chip';
import { Field } from '../ui/field';
import { MediaAddButton, MediaManager } from './media-manager';
import { SectionDivider } from '../layout/section-divider';
import { SheetFrame } from '../layout/sheet-frame';
import { WindowFrame } from '../layout/window-frame';
import { useExerciseDraft } from '@/stores/exercise-draft';
import { TextField } from '../ui/text-field';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  DraftMedia, Exercise, MeasurementKind, MeasurementOption, MuscleGroup,
} from '@/types';

/** `youtube.com/watch?v=x` -> `youtube.com`, for the link row's first line. */
function hostOf(link: string): string {
  return link.replace(/^https?:\/\//i, '').split('/')[0] || link;
}

/**
 * What a new measurement option can be filed under. See `MeasurementOption`.
 *
 * **These used to be labelled `kg`, `Bodyweight` and `+ kg`** — the names of
 * the three options that ship with the app — under the heading "counts
 * towards volume like". So the form asked you to name a new way of measuring
 * and then, apparently, to pick one of the existing ones, in a sentence made
 * of words the app had not explained. The question is a real one and it is
 * the only one here that cannot be changed later without the history going
 * wrong, so it is asked in plain words with the examples that decide it.
 *
 * What it actually determines is what the number you type into a set *is*,
 * which is what makes volume mean anything: eight reps at 100 is eight
 * hundred kilos on a barbell and considerably more on a weighted dip.
 */
const BASES: { basis: MeasurementKind; label: string; hint: string }[] = [
  {
    basis: 'weight_reps',
    label: 'The weight is the whole load',
    hint: 'A barbell, dumbbells, a machine stack. Type 80 and 80 kg moved.',
  },
  {
    basis: 'bodyweight',
    label: 'There is no weight to type',
    hint: 'Push-ups, pull-ups, sit-ups. You log reps, and the load is you.',
  },
  {
    basis: 'bodyweight_plus',
    label: 'The weight is added on top of you',
    hint: 'Weighted dips, a belt on pull-ups. Type 20 and it means you plus 20.',
  },
];

export interface ExerciseFormValues {
  name: string;
  muscleGroupId: string;
  equipment: string;
  description: string;
  links: string[];
  measurementKind: string;
}

interface Props {
  visible: boolean;
  /** Render as a whole screen instead of a window. See `SheetFrame`. */
  inline?: boolean;
  /** Null while adding, the exercise being changed while editing. */
  exercise: Exercise | null;
  groups: MuscleGroup[];
  /** Creates a group without leaving the form, and returns its id. */
  onAddGroup: (name: string) => string;
  /** Every way a set can be measured, built-in and user-added. */
  measurementOptions: MeasurementOption[];
  /** Creates a measurement option from here, and returns its id. */
  onAddMeasurement: (
    input: { name: string; hint: string; basis: MeasurementKind },
  ) => string;
  /** Preselects the group when adding from inside one. */
  initialGroupId?: string;
  /** Media already attached. Empty while adding — see the note below. */
  media: DraftMedia[];
  onAddMedia: (kind: 'image' | 'video', uri: string) => void;
  onRemoveMedia: (id: string) => void;
  onClose: () => void;
  /**
   * The values, and any media picked before the exercise existed.
   *
   * Media attaches to an exercise **id**, and a new exercise has none until it
   * is saved — so files chosen here are held and handed over with the rest,
   * for the caller to attach once there is something to attach them to.
   */
  onSave: (values: ExerciseFormValues, media?: DraftMedia[]) => void;
}

/**
 * Add or edit an exercise. **One form for both**, so the fields sit in the
 * same places whichever you arrived by — the edit screen used to be a
 * separately written form that had drifted into a different order.
 *
 * `measurementKind` is the field that matters most and is easiest to skip
 * past. It decides whether a logged weight means the total load or only the
 * plates added to bodyweight, which decides whether weekly volume means
 * anything at all.
 *
 * **Media is live while editing and deferred while adding.** Attachments hang
 * off an exercise id, and a new exercise does not have one until it is saved;
 * rather than invent a staging area, the section explains that and the slots
 * appear on the next open.
 *
 * The caller gives this sheet a `key` that changes on every open, so each open
 * is a fresh mount and these initialisers run again — which is why there is no
 * effect resetting the fields when `visible` flips.
 */
export function ExerciseFormSheet({
  visible, inline, exercise, groups, onAddGroup, measurementOptions, onAddMeasurement,
  initialGroupId, media, onAddMedia, onRemoveMedia, onClose, onSave,
}: Props) {
  /*
    A new exercise starts from whatever was parked by the last X, if anything.
    An existing one starts from itself: it *is* the draft until Save says
    otherwise. See `useExerciseDraft`.
  */
  const { draft, keep, clear } = useExerciseDraft();
  const parked = exercise ? null : draft;

  const [name, setName] = useState(exercise?.name ?? parked?.name ?? '');
  const [groupId, setGroupId] = useState(
    exercise?.muscleGroupId ?? parked?.muscleGroupId ?? initialGroupId ?? groups[0]?.id ?? '',
  );
  const [equipment, setEquipment] = useState(exercise?.equipment ?? parked?.equipment ?? '');
  const [description, setDescription] = useState(
    exercise?.description ?? parked?.description ?? '',
  );
  const [measurementKind, setMeasurementKind] = useState<string>(
    exercise?.measurementKind ?? parked?.measurementKind ?? 'weight_reps',
  );
  const [links, setLinks] = useState<string[]>(exercise?.links ?? parked?.links ?? []);
  const [draftLink, setDraftLink] = useState('');
  /*
    Media picked before the exercise exists.

    It cannot be written yet — a file is attached to an exercise id — so it is
    held here and handed to the caller on save, which is the first moment there
    is an id to attach it to.
  */
  const [staged, setStaged] = useState<DraftMedia[]>(parked?.media ?? []);

  /* Inline creators, so a missing group or measurement is not a trip away. */
  const [addingGroup, setAddingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [addingMeasure, setAddingMeasure] = useState(false);
  const [measureName, setMeasureName] = useState('');
  const [measureHint, setMeasureHint] = useState('');
  const [measureBasis, setMeasureBasis] = useState<MeasurementKind>('weight_reps');

  const commitGroup = () => {
    const trimmed = groupName.trim();
    if (trimmed.length === 0) return;
    // Selected straight away: creating a group here means you are filing this
    // exercise into it, and leaving it unselected is never what was meant.
    setGroupId(onAddGroup(trimmed));
    setGroupName('');
    setAddingGroup(false);
  };

  const commitMeasure = () => {
    const trimmed = measureName.trim();
    if (trimmed.length === 0) return;
    setMeasurementKind(
      onAddMeasurement({ name: trimmed, hint: measureHint.trim(), basis: measureBasis }),
    );
    setMeasureName('');
    setMeasureHint('');
    setMeasureBasis('weight_reps');
    setAddingMeasure(false);
  };

  /*
    One add handler, used by the slots inside the media panel and by the "+"
    on its rule. Writing it twice is how the staged path and the live path
    drift — and the staged one is the path nobody tests, because it only
    happens on an exercise that does not exist yet.
  */
  const addMedia = (kind: 'image' | 'video', uri: string) => {
    if (exercise) onAddMedia(kind, uri);
    else setStaged((current) => [...current, { id: `${kind}-${Date.now()}`, kind, uri }]);
  };

  const addLink = () => {
    const trimmed = draftLink.trim();
    if (trimmed.length === 0) return;
    setLinks((current) => (current.includes(trimmed) ? current : [...current, trimmed]));
    setDraftLink('');
  };

  const save = () => {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the exercise a name before saving.');
      return;
    }
    /*
      A link typed but not added is still a link the user meant. Committing it
      on save is what stops the commonest way to lose one: filling the box and
      pressing Save without noticing the plus.
    */
    const pending = draftLink.trim();
    const allLinks = pending.length > 0 && !links.includes(pending)
      ? [...links, pending]
      : links;

    clear();
    onSave({
      name: name.trim(),
      muscleGroupId: groupId,
      equipment: equipment.trim(),
      description: description.trim(),
      links: allLinks,
      measurementKind,
    }, staged);
  };

  /**
   * The X: park what is here and close.
   *
   * Closing a window is not abandoning what is in it. Cancel is the button
   * that means that, and it says so — see `useExerciseDraft`.
   */
  const stash = () => {
    if (!exercise) {
      keep({
        name, equipment, description,
        muscleGroupId: groupId,
        measurementKind,
        links,
        media: staged,
      });
    }
    onClose();
  };

  /** Cancel: nothing here was meant to be kept. */
  const abandon = () => {
    clear();
    onClose();
  };

  const head = {
    title: exercise ? 'Edit exercise' : 'New exercise',
    subtitle: exercise ? exercise.name : 'Add one to your library',
    footer: (
      <>
        <Button variant="secondary" label="Cancel" onPress={abandon} style={styles.action} />
        <Button
          label={exercise ? 'Save changes' : 'Add exercise'}
          onPress={save}
          style={styles.action}
        />
      </>
    ),
  };

  const body = (
    <>
      <Panel label="Identity" title="What is it called?" icon={<BarbellIcon size={13} color={colors.textSecondary} />}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Weighted Dips" />
        <Field
          label="Equipment"
          value={equipment}
          onChangeText={setEquipment}
          placeholder="Bodyweight + belt"
        />
        <Text style={styles.hint}>
          Equipment shows under the name everywhere the exercise appears, so
          write what you actually reach for — EZ bar, cable at the mid pulley,
          the leg press by the window.
        </Text>
      </Panel>

      <Panel label="Group" title="Which muscle group?" icon={<SquaresFourIcon size={13} color={colors.textSecondary} />}>
        <ChipRow>
          {groups.map((group) => (
            <Chip
              key={group.id}
              label={group.name}
              selected={group.id === groupId}
              onPress={() => setGroupId(group.id)}
            />
          ))}
          {/*
            The seven groups used to be fixed. They are not any more, and a
            group you have not created yet is discovered exactly here — while
            filing an exercise that belongs to it.
          */}
          <Chip label="+ New group" onPress={() => setAddingGroup(true)} />
        </ChipRow>

        {addingGroup ? (
          <Animated.View
            style={styles.inline}
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(120)}
          >
            <Field
              label="Group name"
              value={groupName}
              onChangeText={setGroupName}
              placeholder="Calves"
            />
            <View style={styles.inlineActions}>
              <Button
                variant="secondary"
                label="Cancel"
                onPress={() => { setGroupName(''); setAddingGroup(false); }}
                style={styles.action}
              />
              <Button label="Add group" onPress={commitGroup} style={styles.action} />
            </View>
          </Animated.View>
        ) : null}
      </Panel>

      <Panel label="Measurement" title="How is a set measured?" icon={<RulerIcon size={13} color={colors.textSecondary} />}>
        <Animated.View style={styles.measurements} layout={LinearTransition.springify()}>
          {measurementOptions.map((option) => {
            const selected = option.id === measurementKind;
            return (
              <Pressable
                key={option.id}
                onPress={() => setMeasurementKind(option.id)}
                style={[styles.measurement, selected && styles.measurementSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <View style={styles.measureText}>
                  <Text style={[styles.measureLabel, selected && { color: colors.accent }]}>
                    {option.name}
                  </Text>
                  {option.hint ? (
                    <Text style={styles.measureHint}>{option.hint}</Text>
                  ) : null}
                </View>
                {/* Custom options say so, so the seeded three stay recognisable. */}
                {!option.builtIn ? (
                  <View style={styles.customTag}>
                    <Text style={styles.customTagText}>yours</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </Animated.View>

        {addingMeasure ? (
          <Animated.View
            style={styles.inline}
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(120)}
          >
            <Field
              label="Name"
              value={measureName}
              onChangeText={setMeasureName}
              placeholder="Bodyweight + kg"
            />
            <Field
              label="Explanation"
              value={measureHint}
              onChangeText={setMeasureHint}
              placeholder="Weighted dips or pull-ups"
            />

            <Text style={styles.inlineLabel}>WHEN YOU LOG A SET, WHAT IS THE NUMBER?</Text>
            <View style={styles.bases}>
              {BASES.map((option) => {
                const on = option.basis === measureBasis;
                return (
                  <Pressable
                    key={option.basis}
                    onPress={() => setMeasureBasis(option.basis)}
                    style={[styles.basis, on && styles.basisOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.basisLabel, on && { color: colors.accent }]}>
                      {option.label}
                    </Text>
                    <Text style={styles.basisHint}>{option.hint}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.hint}>
              This is the arithmetic, not the wording. Volume is reps times the
              load, so the app has to know whether the load is what you typed,
              what you weigh, or both added together. Get it wrong and the
              number is wrong for months with nothing to point at — the two
              bodyweight answers use the weight you record on the Today screen.
            </Text>

            <View style={styles.inlineActions}>
              <Button
                variant="secondary"
                label="Cancel"
                onPress={() => { setMeasureName(''); setAddingMeasure(false); }}
                style={styles.action}
              />
              <Button label="Add it" onPress={commitMeasure} style={styles.action} />
            </View>
          </Animated.View>
        ) : (
          <AddButton label="Add your own" onPress={() => setAddingMeasure(true)} />
        )}
      </Panel>

      <Panel label="Technique" title="How do you do it?" icon={<ReadCvLogoIcon size={13} color={colors.textSecondary} />}>
        <Field
          label="Description"
          multiline
          value={description}
          onChangeText={setDescription}
          placeholder="Lean forward, elbows ~45°, full depth."
        />
        <Text style={styles.hint}>
          Form cues are the thing you forget between sessions. This shows on the
          exercise page and beside you while you log a set.
        </Text>
      </Panel>

      <Panel label="Links" title="Where to watch it" icon={<LinkSimpleIcon size={13} color={colors.textSecondary} />}>
        {links.length > 0 ? (
          <Animated.View style={styles.links} layout={LinearTransition.springify()}>
            {links.map((link) => (
              <Animated.View
                key={link}
                style={styles.linkRow}
                entering={FadeIn.duration(180)}
                exiting={FadeOut.duration(120)}
                layout={LinearTransition.springify()}
              >
                {/*
                  A tile, not a bare icon. It gives the row a left edge to line
                  up against, which is what the earlier version was missing —
                  the icon, the text and the remove button were three things
                  floating at different weights.
                */}
                <View style={styles.linkTile}>
                  <LinkSimpleIcon size={14} color={colors.accent} />
                </View>
                <View style={styles.linkTextWrap}>
                  <Text style={styles.linkHost} numberOfLines={1}>{hostOf(link)}</Text>
                  <Text style={styles.linkPath} numberOfLines={1}>{link}</Text>
                </View>
                <Pressable
                  onPress={() => setLinks((current) => current.filter((item) => item !== link))}
                  hitSlop={10}
                  style={styles.linkRemove}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${link}`}
                >
                  <XIcon size={12} color={colors.warm} weight="bold" />
                </Pressable>
              </Animated.View>
            ))}
          </Animated.View>
        ) : null}

        <View style={styles.linkAdd}>
          <View style={styles.linkField}>
            <LinkSimpleIcon size={14} color={colors.textMuted} />
            <TextField
              style={styles.linkInput}
              value={draftLink}
              onChangeText={setDraftLink}
              placeholder="youtube.com/watch?v=…"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="done"
              onSubmitEditing={addLink}
              accessibilityLabel="New link"
            />
          </View>
          <Pressable
            onPress={addLink}
            style={[styles.linkButton, draftLink.trim().length === 0 && styles.linkButtonOff]}
            accessibilityRole="button"
            accessibilityLabel="Add link"
          >
            <PlusIcon size={16} color={colors.onAccent} weight="bold" />
          </Pressable>
        </View>

        <Text style={styles.hint}>
          A demo video, a form check, an article — as many as you like. Tapping
          one on the exercise page opens it in your browser.
        </Text>
      </Panel>

      <Panel
        label="Media"
        title="Photos & videos"
        icon={<ImagesIcon size={13} color={colors.textSecondary} />}
        action={<MediaAddButton onAdd={addMedia} />}
      >
        {/*
          The slots are here for a new exercise too.

          They used to be replaced by a sentence explaining that media attaches
          to something that exists yet — true, and no help at all: it made the
          one section of the form that shows you what it is for into the one
          section that does not. The files are held instead and attached the
          moment there is an id to attach them to.
        */}
        <View style={styles.mediaWrap}>
          <MediaManager
            media={exercise ? media : staged}
            onAdd={addMedia}
            onRemove={(id) => {
              if (exercise) onRemoveMedia(id);
              else setStaged((current) => current.filter((item) => item.id !== id));
            }}
          />
        </View>
        {exercise ? null : (
          <Text style={styles.hint}>
            These are attached the moment the exercise is saved.
          </Text>
        )}
      </Panel>
    </>
  );

  /*
    A whole screen when a route renders it, a full-size window otherwise.

    It is five sections long, so it is not a thing to float in the middle of
    what you were doing — but it is still something you *do* and then close,
    which is what a window is for. `full` gives it the room of a page without
    pretending you went anywhere.
  */
  if (inline) {
    return (
      <SheetFrame
        visible={visible}
        inline
        title={head.title}
        subtitle={head.subtitle}
        onClose={stash}
        footer={head.footer}
      >
        {body}
      </SheetFrame>
    );
  }

  return (
    <WindowFrame
      visible={visible}
      size="full"
      title={head.title}
      subtitle={head.subtitle}
      onClose={stash}
      footer={head.footer}
    >
      {body}
    </WindowFrame>
  );
}

/**
 * One question: a labelled rule, then the surface it is asked on.
 *
 * The rule is the same chapter break the rest of the app uses, so a form
 * reached from a settings screen keeps that screen's rhythm instead of
 * becoming a column of anonymous boxes.
 */
function Panel({
  label, title, icon, action, children,
}: {
  label: string;
  title: string;
  icon: React.ReactNode;
  /** A control on the rule — the section's own verb, not the form's. */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <SectionDivider label={label} icon={icon} action={action} />
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>{title}</Text>
        {children}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  panel: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  panelTitle: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: colors.text,
  },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 16,
    marginTop: -spacing.xs,
  },
  measurements: { gap: 6 },
  measurement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.inset,
  },
  measurementSelected: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  measureText: { flex: 1, gap: 2 },
  measureLabel: { ...typography.row, color: colors.text },
  measureHint: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  customTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.goldMuted,
  },
  customTagText: { ...typography.caption, fontSize: 12, fontWeight: '700', color: colors.gold },

  /* --- the inline creators --- */
  inline: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  inlineLabel: {
    ...typography.cardLabel,
    fontSize: 12,
    letterSpacing: 1,
    color: colors.textMuted,
    marginBottom: -spacing.sm,
  },
  inlineActions: { flexDirection: 'row', gap: spacing.sm },
  /* Sentences, so they need room to be read rather than scanned. */
  bases: { gap: spacing.sm },
  basis: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.bg,
    gap: 1,
  },
  basisOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  basisLabel: { ...typography.row, fontWeight: '600', color: colors.text },
  basisHint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 16,
  },

  /* --- links --- */
  links: { gap: 5 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
  },
  linkTile: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentMuted,
  },
  linkTextWrap: { flex: 1, gap: 1 },
  linkHost: { ...typography.row, fontSize: 13, fontWeight: '600', color: colors.text },
  linkPath: { ...typography.caption, fontSize: 12, color: colors.textFaint },
  linkRemove: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  linkAdd: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  linkField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingHorizontal: spacing.md,
  },
  /*
    46, not 40.

    A URL is the longest thing typed on this form and it was going into the
    shortest box on it — and the box sat beside a 42pt add button, so it read
    as the smaller half of a control rather than as a field.
  */
  linkInput: { flex: 1, height: 46, paddingVertical: 0, fontSize: 14, color: colors.text },
  linkButton: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  linkButtonOff: { opacity: 0.35 },
  // MediaManager brings its own padding, meant for sitting inside a Card.
  /*
    All four sides, not three.

    `MediaManager` pads itself for sitting bare inside a `Card`; a `Panel` is
    already padded, so the manager's padding has to come back off or the
    section is inset twice. It gained a top pad when the tiles turned out to
    be sitting on the card's own border, and this has to match it.
  */
  mediaWrap: { margin: -spacing.lg },
});
