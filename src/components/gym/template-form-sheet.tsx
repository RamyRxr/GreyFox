import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import {
  BarbellIcon, CheckIcon, ClipboardTextIcon, MinusIcon, NoteIcon, PlusIcon, TimerIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { Card, CardLabel } from '../layout/card';
import { Field } from '../ui/field';
import { SectionDivider } from '../layout/section-divider';
import { BrowseSheet } from '../layout/browse-sheet';
import { SheetFrame } from '../layout/sheet-frame';
import { WindowFrame } from '../layout/window-frame';
import { TextField } from '../ui/text-field';
import { Toggle } from '../ui/toggle';
import { formatRest, parseNumber } from '@/lib';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { Exercise, MuscleGroup, WorkoutTemplate } from '@/types';

/** One tap of the rest stepper. Rest is adjusted in fives, never in ones. */
const REST_STEP = 5;
/** One tap of the duration stepper. A session is planned in five-minute blocks. */
const MINUTES_STEP = 5;

/**
 * How tall a stepper's value box is — and therefore how tall the inherited
 * reading that replaces it must be, so the card does not resize when the
 * switch is thrown.
 */
const STEPPER_HEIGHT = 38;

const REST_MAX = 60 * 60;
const MINUTES_MAX = 8 * 60;

interface Props {
  visible: boolean;
  /** Render as a whole screen instead of a window. See `SheetFrame`. */
  inline?: boolean;
  /** Null while adding, the template being changed while editing. */
  template: WorkoutTemplate | null;
  /** The global rest this template follows unless it overrides it. */
  defaultRestSeconds: number;
  /** The library to choose from. */
  exercises: Exercise[];
  /** Named so the picker can be searched by muscle group as well as by name. */
  groups: MuscleGroup[];
  /** What is already in this template, when one is being edited. */
  initialExerciseIds?: string[];
  /** Opens the new-exercise window. The caller owns it — see the call sites. */
  onNewExercise?: () => void;
  onClose: () => void;
  onSave: (values: {
    name: string;
    description: string;
    restSeconds: number | null;
    plannedMinutes: number | null;
    /**
     * What goes in it, in the order chosen.
     *
     * Part of saving the template rather than a second step afterwards: a
     * template with no exercises cannot start a session, so a form that
     * finishes without asking has finished nothing.
     */
    exerciseIds: string[];
  }) => void;
}

/**
 * Add or edit a workout template.
 *
 * **Split by rules, not stacked in panels**, the same way the Gym settings
 * screen and Foods & Meals separate their sections — a `SectionDivider` reads
 * as a chapter break, where a boxed panel implies the section is a peer of the
 * cards inside it.
 *
 * **The two timings are steppers, not text fields.** Both are adjusted in
 * coarse jumps far more often than they are typed, and both are read back as
 * a single number on the template's own page — so the control shows that
 * number at the size it will be read, with the box still there for the times a
 * preset is not what you want.
 *
 * **Rest inherits by default.** A template with no opinion stores `null` and
 * follows Settings as it changes; copying the current default in at creation
 * would freeze it, and raising the global rest later would leave every
 * existing template on the old value with nothing to explain why. The switch
 * is what makes that visible rather than hiding it behind an empty field.
 */
export function TemplateFormSheet({
  visible, inline, template, defaultRestSeconds, exercises, groups,
  initialExerciseIds = [], onNewExercise, onClose, onSave,
}: Props) {
  const [name, setName] = useState(template?.name ?? '');
  const [description, setDescription] = useState(template?.description ?? '');

  const [overridesRest, setOverridesRest] = useState(template?.restSeconds !== null
    && template?.restSeconds !== undefined);
  const [rest, setRest] = useState(template?.restSeconds ?? defaultRestSeconds);
  const [minutes, setMinutes] = useState(template?.plannedMinutes ?? 0);
  /** What goes in the day. Held here and saved with the rest of the form. */
  const [chosen, setChosen] = useState<string[]>(initialExerciseIds);
  /** The library, open over this window. See the note on `busy` below. */
  const [choosing, setChoosing] = useState(false);

  const trimmed = name.trim();
  const byId = (id: string) => exercises.find((exercise) => exercise.id === id);

  const save = () => {
    if (trimmed.length === 0) return;
    onSave({
      name: trimmed,
      description: description.trim(),
      restSeconds: overridesRest ? rest : null,
      // Zero is "no plan", not a zero-minute session.
      plannedMinutes: minutes > 0 ? minutes : null,
      exerciseIds: chosen,
    });
  };

  const toggle = (id: string) =>
    setChosen((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  const head = {
    title: template ? 'Edit template' : 'New template',
    subtitle: template ? template.name : 'A repeatable session',
    footer: (
      <>
        <Button variant="secondary" label="Cancel" onPress={onClose} style={styles.action} />
        <Button
          label={template ? 'Save changes' : 'Add template'}
          onPress={save}
          style={[styles.action, trimmed.length === 0 && styles.off]}
        />
      </>
    ),
  };

  const body = (
    <>
      {/* ---------------------------------------------------------- identity */}

      <SectionDivider
        label="The day"
        icon={<ClipboardTextIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <CardLabel>What it is called</CardLabel>
        <View style={styles.fields}>
          <Field
            label="Name"
            size="title"
            value={name}
            onChangeText={setName}
            placeholder="Push day"
            leading={
              <BarbellIcon
                size={17}
                color={trimmed.length > 0 ? colors.accent : colors.textFaint}
              />
            }
          />
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Heavy chest, light triceps"
            multiline
            leading={
              <NoteIcon
                size={16}
                color={description.trim().length > 0 ? colors.accent : colors.textFaint}
              />
            }
          />
          <Text style={styles.hint}>
            The description shows under the name on this day&apos;s own page. One
            line about what it is for is usually enough.
          </Text>
        </View>
      </Card>

      {/* ----------------------------------------------------------- pacing */}

      <SectionDivider
        label="Pacing"
        icon={<TimerIcon size={13} color={colors.textSecondary} />}
      />

      {/*
        Two timings, one card, split down the middle.

        They were two stacked cards, each with its own label and its own
        full-width stepper, and between them they took most of a screen to
        carry two numbers. They are the same kind of answer to the same
        question — how this day is paced — so they read better side by side
        than one after the other, and the rule between them does the work the
        second card's border used to.

        The inherit switch spans both, above the rule, because it governs one
        half and has to be read before that half means anything.
      */}
      <Card>
        <CardLabel>How the day is paced</CardLabel>

        <View style={styles.inheritRow}>
          <View style={styles.inheritText}>
            <Text style={styles.inheritLabel}>Set a rest just for this day</Text>
            <Text style={styles.inheritHint}>
              {overridesRest
                ? 'This day ignores the global rest.'
                : `Following the global ${formatRest(defaultRestSeconds)}, and will keep following it if you change it.`}
            </Text>
          </View>
          <Toggle value={overridesRest} onValueChange={setOverridesRest} />
        </View>

        <View style={styles.split}>
          <View style={styles.half}>
            <Text style={styles.halfLabel}>REST</Text>
            {overridesRest ? (
              <Animated.View
                style={styles.halfFill}
                entering={FadeIn.duration(180)}
                exiting={FadeOut.duration(120)}
              >
                <Stepper
                  value={rest}
                  unit="seconds"
                  display={formatRest(rest)}
                  min={0}
                  max={REST_MAX}
                  step={REST_STEP}
                  onChange={setRest}
                  label="rest"
                />
              </Animated.View>
            ) : (
              /* Same height as the stepper it stands in for, so throwing the
                 switch changes what the half says and not how tall it is. */
              <View style={styles.inherited}>
                <Text style={styles.inheritedValue}>{formatRest(defaultRestSeconds)}</Text>
                <Text style={styles.inheritedLabel}>from Settings</Text>
              </View>
            )}
          </View>

          <View style={styles.splitRule} />

          <View style={styles.half}>
            <Text style={styles.halfLabel}>DURATION</Text>
            <Stepper
              value={minutes}
              unit="minutes"
              display={minutes > 0 ? `${minutes}` : '—'}
              min={0}
              max={MINUTES_MAX}
              step={MINUTES_STEP}
              onChange={setMinutes}
              label="workout duration"
            />
          </View>
        </View>

        <Text style={styles.cardHint}>
          Duration is a plan, never a measurement. Once this day has actually
          been run, its page shows the real average instead and this becomes the
          fallback. Leave it at zero for no plan at all.
        </Text>
      </Card>

      {/* -------------------------------------------------------- exercises */}

      {/*
        Part of the form, not a step after it.

        Saving used to hand you straight to a separate picker, because a
        template with no exercises cannot start a session — which is to say the
        form was finishing without having asked its last question. It asks it
        here, and Save means saved.
      */}
      <SectionDivider
        label="What is in it"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={chosen.length > 0 ? String(chosen.length) : undefined}
      />

      <Card>
        <CardLabel>Exercises</CardLabel>

        {chosen.length === 0 ? (
          <Text style={styles.cardHint}>
            Nothing in it yet. A day needs at least one exercise before it can
            start a session.
          </Text>
        ) : (
          <View style={styles.chosen}>
            {chosen.map((id) => {
              const exercise = byId(id);
              return (
                <Pressable
                  key={id}
                  style={styles.chosenChip}
                  onPress={() => toggle(id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${exercise?.name ?? 'exercise'}`}
                >
                  <Text style={styles.chosenLabel} numberOfLines={1}>
                    {exercise?.name ?? 'Removed exercise'}
                  </Text>
                  <MinusIcon size={11} color={colors.accent} weight="bold" />
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={styles.chooseWrap}>
          <Button
            variant="secondary"
            label={chosen.length === 0 ? 'Choose exercises' : 'Change what is in it'}
            onPress={() => setChoosing(true)}
          />
        </View>
      </Card>
    </>
  );

  /*
    One window at a time: the library opens over this one, and this one hides
    while it is up rather than unmounting — the half-filled form waits
    underneath. The same rule every stacked surface in this app follows.
  */
  const frame = inline ? (
    <SheetFrame
      visible={visible && !choosing}
      inline
      title={head.title}
      subtitle={head.subtitle}
      onClose={onClose}
      footer={head.footer}
    >
      {body}
    </SheetFrame>
  ) : (
    <WindowFrame
      visible={visible && !choosing}
      size="full"
      title={head.title}
      subtitle={head.subtitle}
      onClose={onClose}
      footer={head.footer}
    >
      {body}
    </WindowFrame>
  );

  return (
    <>
      {frame}

      <BrowseSheet
        window
        size="tall"
        visible={choosing}
        title="Choose exercises"
        onClose={() => setChoosing(false)}
        items={exercises}
        keyOf={(exercise) => exercise.id}
        nameText={(exercise) => exercise.name}
        searchText={(exercise) =>
          `${exercise.name} ${exercise.equipment ?? ''} ${
            groups.find((group) => group.id === exercise.muscleGroupId)?.name ?? ''
          }`
        }
        placeholder="Search exercises"
        emptyIcon={<BarbellIcon size={24} color={colors.textFaint} />}
        /*
          One sentence, wrapped by a narrow column rather than by hand.

          Hard line breaks in a hint are a guess about how wide the phone is;
          `empty` is capped and centred instead, so it lands on about three
          lines on anything and stays readable on everything else.
        */
        emptyHint={
          exercises.length === 0
            ? 'Your library is empty. Create an exercise with the button beside the search, and it can go in this day.'
            : 'Nothing matches that. Try a different search, or create it with the button beside the search.'
        }
        action={
          onNewExercise ? (
            <Pressable
              style={styles.searchAdd}
              onPress={onNewExercise}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Create a new exercise"
            >
              <PlusIcon size={16} color={colors.accent} weight="bold" />
            </Pressable>
          ) : undefined
        }
        renderItem={(exercise) => {
          const on = chosen.includes(exercise.id);
          return (
            <Pressable
              style={[styles.pickRow, on && styles.pickRowOn]}
              onPress={() => toggle(exercise.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={exercise.name}
            >
              <View style={[styles.pickCheck, on && styles.pickCheckOn]}>
                {on ? <CheckIcon size={11} color={colors.onAccent} weight="bold" /> : null}
              </View>
              <View style={styles.pickText}>
                <Text style={styles.pickName} numberOfLines={1}>{exercise.name}</Text>
                <Text style={styles.pickSub} numberOfLines={1}>
                  {groups.find((group) => group.id === exercise.muscleGroupId)?.name ?? 'Gym'}
                  {exercise.equipment ? ` · ${exercise.equipment}` : ''}
                </Text>
              </View>
            </Pressable>
          );
        }}
        footer={
          <>
            <Button
              variant="secondary"
              label="Cancel"
              onPress={() => { setChosen(initialExerciseIds); setChoosing(false); }}
              style={styles.action}
            />
            <Button
              label={chosen.length === 0 ? 'OK' : `OK · ${chosen.length}`}
              onPress={() => setChoosing(false)}
              style={styles.action}
            />
          </>
        }
      />
    </>
  );
}

/**
 * A value between two steppers, with the number still typeable.
 *
 * Sized for half a card rather than a whole one. It used to be 46pt buttons
 * around a full-width box, which put a three-character number in the middle of
 * roughly 200 points of nothing — the box looked like it was waiting for a
 * sentence. Two of these now sit side by side in the space one of them had,
 * and the buttons came down with the box because a stepper that dwarfs its own
 * value reads as two buttons with a label between them.
 *
 * Still typeable, and the buttons keep a 44pt touch target through `hitSlop`
 * even though they draw at 30 — shrinking what a control looks like is not a
 * reason to shrink what it is.
 */
function Stepper({
  value, unit, display, min, max, step, onChange, label,
}: {
  value: number;
  unit: string;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  label: string;
}) {
  const clamp = (next: number) => Math.min(Math.max(Math.round(next), min), max);

  return (
    <View style={styles.stepperRow}>
      <Pressable
        style={[styles.stepperButton, value <= min && styles.stepperOff]}
        hitSlop={7}
        onPress={value <= min ? undefined : () => onChange(clamp(value - step))}
        accessibilityRole="button"
        accessibilityLabel={`Less ${label}`}
        accessibilityState={{ disabled: value <= min }}
      >
        <MinusIcon size={13} color={colors.accent} weight="bold" />
      </Pressable>

      <View style={styles.valueBox}>
        <TextField
          style={styles.valueInput}
          value={value > 0 ? String(value) : ''}
          placeholder={display}
          placeholderTextColor={colors.textFaint}
          onChangeText={(text) => onChange(clamp(parseNumber(text) ?? 0))}
          keyboardType="number-pad"
          accessibilityLabel={label}
        />
        <Text style={styles.valueUnit}>{unit}</Text>
      </View>

      <Pressable
        style={[styles.stepperButton, value >= max && styles.stepperOff]}
        hitSlop={7}
        onPress={value >= max ? undefined : () => onChange(clamp(value + step))}
        accessibilityRole="button"
        accessibilityLabel={`More ${label}`}
        accessibilityState={{ disabled: value >= max }}
      >
        <PlusIcon size={13} color={colors.accent} weight="bold" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  off: { opacity: 0.4 },
  /* What is in the day, as removable chips — the order they were chosen in. */
  chosen: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  chosenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  chosenLabel: { flexShrink: 1, fontSize: 12.5, fontWeight: '500', color: colors.accent },
  chooseWrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  /* Square, and exactly as tall as the search field it stands beside. */
  searchAdd: {
    width: layout.searchOuter,
    height: layout.searchOuter,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '66',
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pickRowOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  pickCheck: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 1.5, borderColor: colors.neutral700,
    alignItems: 'center', justifyContent: 'center',
  },
  pickCheckOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  pickText: { flex: 1, gap: 1 },
  pickName: { ...typography.row, color: colors.text },
  pickSub: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  fields: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 16,
    marginTop: -spacing.xs,
  },
  cardHint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },

  /* --- the inherit switch --- */
  inheritRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  inheritText: { flex: 1, gap: 2 },
  inheritLabel: { ...typography.row, color: colors.text },
  inheritHint: { ...typography.caption, fontSize: 12, color: colors.textMuted, lineHeight: 15 },
  inherited: {
    height: STEPPER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  inheritedValue: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  inheritedLabel: { ...typography.caption, fontSize: 11, color: colors.textFaint },

  /* --- the two halves --- */
  split: {
    flexDirection: 'row',
    // Stretch, so the rule between them runs the height of the taller half
    // rather than the height of whichever one is written first.
    alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  half: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  halfFill: { alignSelf: 'stretch' },
  halfLabel: {
    ...typography.cardLabel,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.textMuted,
  },
  splitRule: { width: StyleSheet.hairlineWidth, backgroundColor: colors.divider },

  /* --- stepper --- */
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: spacing.sm,
  },
  stepperButton: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  stepperOff: { opacity: 0.35 },
  valueBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: STEPPER_HEIGHT,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  valueInput: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.text,
    // Without this the value visibly jitters as the stepper changes its width.
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
    height: 21,
  },
  valueUnit: { ...typography.caption, fontSize: 10.5, color: colors.textFaint },
});
