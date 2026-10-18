import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import {
  BarbellIcon, CheckIcon, MinusCircleIcon, PencilSimpleIcon, SlidersHorizontalIcon,
} from 'phosphor-react-native';

import { AddButton } from '../ui/button';
import { Card, CardLabel } from '../layout/card';
import { EmptyState } from '../ui/empty-state';
import { ExerciseCard } from './exercise-card';
import { SectionDivider } from '../layout/section-divider';
import { WindowFrame } from '../layout/window-frame';
import { StatRow, StatTile } from '../layout/stat-tile';
import type { BestSet, LastPerformed } from '@/features/gym';
import { formatRest, formatSpanHm, plural } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise, WorkoutTemplate } from '@/types';

interface Props {
  visible: boolean;
  template: WorkoutTemplate | null;
  /** Every exercise, keyed by id, so the list can resolve the template's ids. */
  exercisesById: Map<string, Exercise>;
  /** The global rest, used when this template does not override it. */
  defaultRestSeconds: number;
  /** How often it has been run. The measured average lives with the history. */
  history: { times: number; avgMinutes: number | null };
  pinnedExerciseIds: string[];
  lastPerformed: Record<string, LastPerformed>;
  bestSets: Record<string, BestSet>;
  /** First photo per exercise id. See `useExerciseThumbnails`. */
  thumbnails: Record<string, string>;
  onClose: () => void;
  /** Opens the form for name, rest, planned length and description. */
  onEditDetails: () => void;
  onOpenExercise: (id: string) => void;
  onEditExercise: (id: string) => void;
  onTogglePinExercise: (id: string) => void;
  onRemoveExercise: (id: string) => void;
  onAddExercises: () => void;
  /** Floats over the window — the Undo after removing an exercise. */
  overlay?: ReactNode;
}

/**
 * One workout template, read before it is run.
 *
 * The card that opens this used to open the edit form instead, which meant
 * there was no way to *look at* a template — only to change one. Reading and
 * editing are different intentions and the pencil now separates them: tapping
 * the card asks "what is this session", tapping the pencil says "change it".
 *
 * **Edit mode is a mode, not a screen.** Removing an exercise and adding one
 * are the same job seen from two sides, so they appear together and only when
 * asked for. Outside it the list is inert, which is what makes tapping a card
 * to read an exercise safe.
 */
export function TemplateDetailSheet({
  visible, template, exercisesById, defaultRestSeconds, history,
  pinnedExerciseIds, lastPerformed, bestSets, thumbnails,
  onClose, onEditDetails, onOpenExercise, onEditExercise,
  onTogglePinExercise, onRemoveExercise, onAddExercises, overlay,
}: Props) {
  const styles = useStyles();

  const [editing, setEditing] = useState(false);

  if (!template) return null;

  const restSeconds = template.restSeconds ?? defaultRestSeconds;
  const overrides = template.restSeconds !== null;

  // An exercise archived out of the library leaves a gap rather than silently
  // shortening the template, so the ids are mapped and then filtered — never
  // filtered first, which would hide that something is missing.
  const exercises = template.exerciseIds.map((id) => exercisesById.get(id));
  const present = exercises.filter((item): item is Exercise => item !== undefined);
  const missing = exercises.length - present.length;

  /*
    The length you set, not the length it has averaged.

    It used to show the measured average once the template had been run, on
    the reasoning that a template which has been done seven times knows how
    long it takes better than the plan does. True, and not what this tile is
    for: beside "rest" and "times done" it is read as part of the template's
    *definition* — what this day is meant to be — and the average belongs
    with the history rather than with the setting it silently replaced.
  */
  const lengthValue = template.plannedMinutes !== null
    ? formatSpanHm(template.plannedMinutes)
    : '—';

  const close = () => {
    setEditing(false);
    onClose();
  };

  return (
    /*
      A window, sized to what is in it.

      This was a full-screen push with a back caret, which is the shape of a
      place you go — and you are not going anywhere: you tapped an eye on a
      card to see what a template holds, and you want to be back on the list
      a second later. `fit` means a three-exercise template is a small
      window and a twelve-exercise one fills the screen, so the size says
      how much is in it before you read a word.

      No footer. Reading has no verb to confirm, and the two things you
      might do next — change it, or leave — are both in the head.
    */
    <WindowFrame
      visible={visible}
      title={template.name}
      subtitle={`${template.exerciseIds.length} ${plural(template.exerciseIds.length, 'exercise')}`}
      onClose={close}
      overlay={overlay}
      actions={
        <Pressable
          onPress={() => setEditing((current) => !current)}
          style={[styles.action, editing && styles.actionOn]}
          accessibilityRole="button"
          accessibilityState={{ expanded: editing }}
          accessibilityLabel={editing ? 'Done editing' : `Edit ${template.name}`}
        >
          {editing
            ? <CheckIcon size={17} color={colors.onAccent} weight="bold" />
            : <PencilSimpleIcon size={17} color={colors.accent} />}
        </Pressable>
      }
    >
      <StatRow>
        <StatTile value={lengthValue} label="planned" />
        <StatTile value={formatRest(restSeconds)} label={overrides ? 'rest · custom' : 'rest'} accent />
        <StatTile value={String(history.times)} label={`${plural(history.times, 'time')} done`} />
      </StatRow>

      {template.description ? (
        <Card>
          <CardLabel>What it is for</CardLabel>
          <Text style={styles.description}>{template.description}</Text>
        </Card>
      ) : null}

      {/*
        Only in edit mode. A row offering to change the name is noise on a
        screen you opened to read.
      */}
      {editing ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(110)}>
          <Card>
            <Pressable
              style={styles.detailsRow}
              onPress={onEditDetails}
              accessibilityRole="button"
              accessibilityLabel="Edit name, rest and planned length"
            >
              <SlidersHorizontalIcon size={17} color={colors.accent} />
              <View style={styles.detailsText}>
                <Text style={styles.detailsTitle}>Name, rest & length</Text>
                <Text style={styles.detailsHint}>
                  {overrides
                    ? `Overriding the global rest with ${formatRest(restSeconds)}`
                    : `Following the global rest of ${formatRest(defaultRestSeconds)}`}
                </Text>
              </View>
            </Pressable>
          </Card>
        </Animated.View>
      ) : null}

      <SectionDivider
        label="Exercises"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={present.length > 0 ? String(present.length) : undefined}
      />

      {present.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BarbellIcon size={28} color={colors.textFaint} />}
            title="Nothing in this template yet"
            hint={
              editing
                ? 'Add exercises from your library below.'
                : 'Tap the pencil above to add exercises from your library.'
            }
          />
        </Card>
      ) : null}

      {/*
        A plain View, not an animated one.

        `ExerciseCard` already carries `CARD_MOTION.layout`, and nesting that
        inside a second layout animation left the cards' touch regions behind
        their drawn positions on Android — the pin and edit buttons in here
        simply did not respond, while the identical controls on a template card
        (which has no such wrapper) did. One layout animation per subtree.
      */}
      <View style={styles.list}>
        {present.map((exercise) => (
          <ExerciseCard
            key={exercise.id}
            exercise={exercise}
            pinned={pinnedExerciseIds.includes(exercise.id)}
            last={lastPerformed[exercise.id]}
            best={bestSets[exercise.id]}
            thumbUri={thumbnails[exercise.id]}
            onOpen={() => onOpenExercise(exercise.id)}
            onTogglePin={() => onTogglePinExercise(exercise.id)}
            onEdit={() => onEditExercise(exercise.id)}
            /*
              Remove, not delete — and only while editing. This takes the
              exercise out of *this* template; the library keeps it, which is
              why the icon is a minus rather than a bin.
            */
            onDelete={editing ? () => onRemoveExercise(exercise.id) : undefined}
            deleteIcon={<MinusCircleIcon size={17} color={colors.warm} weight="fill" />}
            deleteVerb="Remove from this template,"
          />
        ))}
      </View>

      {missing > 0 ? (
        <Text style={styles.missing}>
          {missing} {plural(missing, 'exercise')} in this template
          {missing === 1 ? ' is' : ' are'} no longer in your library.
        </Text>
      ) : null}

      {editing ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(110)}>
          <AddButton label="Add exercise" onPress={onAddExercises} />
        </Animated.View>
      ) : null}
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  /* Matches SheetFrame's back button so the two ends of the bar balance. */
  action: {
    width: 40,
    height: 40,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  actionOn: { backgroundColor: t.colors.accent },
  description: {
    ...typography.row,
    color: t.colors.textSecondary,
    lineHeight: 20,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.lg,
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
  },
  detailsText: { flex: 1, gap: 1 },
  detailsTitle: { ...typography.row, fontWeight: '500', color: t.colors.text },
  detailsHint: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  list: { gap: t.spacing.md },
  missing: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.warm,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
