import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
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
import { TextField } from '../ui/text-field';
import { colors, makeStyles, typography } from '@/theme';
import type {
  DraftMedia, Exercise, MeasurementKind, MeasurementOption, MuscleGroup,
} from '@/types';
import type { ExerciseForm } from './use-exercise-form';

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

interface Props {
  form: ExerciseForm;
  /** The exercise being edited, or null while creating. Media differs. */
  exercise: Exercise | null;
  groups: MuscleGroup[];
  onAddGroup: (name: string) => string;
  measurementOptions: MeasurementOption[];
  onAddMeasurement: (
    input: { name: string; hint: string; basis: MeasurementKind },
  ) => string;
  media: DraftMedia[];
  onAddMedia: (kind: 'image' | 'video', uri: string) => void;
  onRemoveMedia: (id: string) => void;
}

/**
 * The six panels of the exercise form — no frame, no buttons.
 *
 * **Separated from the frame so two different surfaces can wear it.** The
 * form sheet puts these in a window with Save and Cancel at the foot; an
 * exercise detail sheet editing in place puts the same panels in its own
 * body, with Done in its head. Neither is a special case of the other, and
 * while the fields lived inside the sheet there was no way for the second
 * one to exist.
 *
 * The inline creators for a missing group or measurement stay here, because
 * they are field interactions rather than form state — nothing outside these
 * panels has a use for "is the new-group box open".
 */
export function ExerciseFormFields({
  form, exercise, groups, onAddGroup, measurementOptions, onAddMeasurement,
  media, onAddMedia, onRemoveMedia,
}: Props) {
  const styles = useStyles();

  const {
    name, setName, groupId, setGroupId, equipment, setEquipment,
    description, setDescription, measurementKind, setMeasurementKind,
    links, setLinks, draftLink, setDraftLink, staged, setStaged,
  } = form;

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

  return (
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
}

/**
 * One section of the form: a labelled rule, then a padded surface.
 *
 * The rule carries the section's own control where it has one — the media
 * panel's "+" — because a button inside the panel reads as part of the
 * content rather than as something done to the section.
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
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  action: { flex: 1 },
  panel: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  panelTitle: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: t.colors.text,
  },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    lineHeight: 16,
    marginTop: -t.spacing.xs,
  },
  measurements: { gap: 6 },
  measurement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.divider,
    backgroundColor: t.colors.inset,
  },
  measurementSelected: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  measureText: { flex: 1, gap: 2 },
  measureLabel: { ...typography.row, color: t.colors.text },
  measureHint: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  customTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.goldMuted,
  },
  customTagText: { ...typography.caption, fontSize: 12, fontWeight: '700', color: t.colors.gold },
  inline: {
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
  },
  inlineLabel: {
    ...typography.cardLabel,
    fontSize: 12,
    letterSpacing: 1,
    color: t.colors.textMuted,
    marginBottom: -t.spacing.sm,
  },
  inlineActions: { flexDirection: 'row', gap: t.spacing.sm },
  bases: { gap: t.spacing.sm },
  basis: {
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.sm,
    borderWidth: 1,
    borderColor: t.colors.divider,
    backgroundColor: t.colors.bg,
    gap: 1,
  },
  basisOn: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  basisLabel: { ...typography.row, fontWeight: '600', color: t.colors.text },
  basisHint: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    lineHeight: 16,
  },
  links: { gap: 5 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  linkTile: {
    width: 30,
    height: 30,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
  },
  linkTextWrap: { flex: 1, gap: 1 },
  linkHost: { ...typography.row, fontSize: 13, fontWeight: '600', color: t.colors.text },
  linkPath: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  linkRemove: {
    width: 26,
    height: 26,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.bg,
  },
  linkAdd: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  linkField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    paddingHorizontal: t.spacing.md,
  },
  linkInput: { flex: 1, height: 46, paddingVertical: 0, fontSize: 14, color: t.colors.text },
  linkButton: {
    width: 42,
    height: 42,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  linkButtonOff: { opacity: 0.35 },
  mediaWrap: { margin: -t.spacing.lg },
}));
