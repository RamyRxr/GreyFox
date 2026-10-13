import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, CheckIcon, ClipboardTextIcon, MinusIcon, NoteIcon, TimerIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { Card, CardLabel } from '../layout/card';
import { Field } from '../ui/field';
import { SectionDivider } from '../layout/section-divider';
import { BrowseSheet } from '../layout/browse-sheet';
import { SheetFrame } from '../layout/sheet-frame';
import { WindowFrame } from '../layout/window-frame';
import { Stepper } from '../ui/stepper';
import { formatRestTight, formatSpanHm } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise, MuscleGroup, WorkoutTemplate } from '@/types';

/** One tap of the rest stepper. Rest is adjusted in fives, never in ones. */
const REST_STEP = 5;
/** One tap of the duration stepper. A session is planned in five-minute blocks. */
const MINUTES_STEP = 10;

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
  const styles = useStyles();

  const [name, setName] = useState(template?.name ?? '');
  const [description, setDescription] = useState(template?.description ?? '');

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
      restSeconds: rest,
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

        {/*
          Both halves are always live now.

          There used to be a switch above this — "set a rest just for this
          day" — and below it the rest half stood as dead text reading the
          global value until you threw it. That made the commonest edit a
          two-step one, and it put a decision ("does this day inherit?") in
          front of a number, when writing a different number *is* the
          decision. A template now always carries its own rest; the global
          one seeds it, which is what inheriting was worth.
        */}
        <View style={styles.split}>
          <View style={styles.half}>
            <Text style={styles.halfLabel}>REST</Text>
            <Stepper
              value={rest}
              display={formatRestTight(rest)}
              min={0}
              max={REST_MAX}
              step={REST_STEP}
              onChange={setRest}
              label="rest"
            />
          </View>

          <View style={styles.splitRule} />

          <View style={styles.half}>
            <Text style={styles.halfLabel}>DURATION</Text>
            <Stepper
              value={minutes}
              display={formatSpanHm(minutes)}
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
        // Hundreds of rows, drawn a screen at a time; a tick redraws its row.
        virtualized
        extraData={chosen}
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
        onNew={onNewExercise}
        newLabel="New exercise"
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

const useStyles = makeStyles((t) => ({
  action: { flex: 1 },
  off: { opacity: 0.4 },
  /* What is in the day, as removable chips — the order they were chosen in. */
  chosen: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.sm,
  },
  chosenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
  chosenLabel: { flexShrink: 1, fontSize: 12.5, fontWeight: '500', color: t.colors.accent },
  chooseWrap: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pickRowOn: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  pickCheck: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 1.5, borderColor: t.colors.neutral700,
    alignItems: 'center', justifyContent: 'center',
  },
  pickCheckOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  pickText: { flex: 1, gap: 1 },
  pickName: { ...typography.row, color: t.colors.text },
  pickSub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  fields: { gap: t.spacing.md, paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    lineHeight: 16,
    marginTop: -t.spacing.xs,
  },
  cardHint: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.lg,
  },

  /* --- the inherit switch --- */

  /* --- the two halves --- */
  split: {
    flexDirection: 'row',
    // Stretch, so the rule between them runs the height of the taller half
    // rather than the height of whichever one is written first.
    alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  half: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.md,
  },
  halfLabel: {
    ...typography.cardLabel,
    fontSize: 11,
    letterSpacing: 1.2,
    color: t.colors.textMuted,
  },
  splitRule: { width: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },

  /* --- stepper --- */
}));
