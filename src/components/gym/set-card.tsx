import { useEffect, useState } from 'react';
import {
  Animated, Easing, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import {
  ArrowBendDownRightIcon, ArrowUUpLeftIcon, CheckIcon, TrashIcon, XIcon,
} from 'phosphor-react-native';

import { Card } from '../layout/card';
import { useStrings } from '@/i18n';
import { parseNumber, unsignedText } from '@/lib';
import { colors, makeStyles, motion, typography } from '@/theme';
import type { DraftPart, DraftSet, WorkoutSet } from '@/types';

interface SetCardProps {
  index: number;
  set: DraftSet;
  bodyweight: boolean;
  added: boolean;
  /** Offered on the last row only, so there is one suggestion, not a column. */
  suggestion: WorkoutSet | null;
  onChange: (partIndex: number, key: keyof DraftPart, text: string) => void;
  onAddPart: () => void;
  onRemovePart: (partIndex: number) => void;
  onRepeat: () => void;
  onRemove: () => void;
}

/**
 * A set as a card rather than a table row.
 *
 * The number badge fills in when the row is complete, which gives the list a
 * readable state at a glance: solid badges are done, hollow ones are not. That
 * is the same information the old accent-coloured digit carried, at a size you
 * can read without looking closely.
 */
export function SetCard({
  index, set, bodyweight, added, suggestion, onChange, onAddPart, onRemovePart,
  onRepeat, onRemove,
}: SetCardProps) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.workout.setCard;
  const number = index + 1;

  /*
    The set is complete when its *first* part is, not when all of them are.

    A drop just added is blank by definition, and holding the whole set open
    because of it would un-tick a set that was genuinely done the moment you
    reached for the second weight.
  */
  const first = set.parts[0];
  const reps = parseNumber(first?.reps ?? '');
  const weight = parseNumber(first?.weightKg ?? '');
  const complete = reps !== null && (bodyweight || weight !== null);
  const dropped = set.parts.length > 1;

  /*
    A completed set gets a small scale bounce, so logging one reads as a win
    rather than as a field losing focus.

    Held in `useState` with a lazy initialiser rather than the usual
    `useRef(new Animated.Value(1)).current`. Both give one stable value for the
    life of the component, but reading `.current` during render is exactly what
    a ref is not for, and the rule that says so is right — the value is only
    ever driven from the effect below.
  */
  const [bounce] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!complete) return;
    Animated.sequence([
      Animated.timing(bounce, {
        toValue: 1.14, duration: motion.fast,
        easing: Easing.out(Easing.quad), useNativeDriver: true,
      }),
      Animated.spring(bounce, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  }, [complete, bounce]);

  /* Every part counts towards what the set moved — that is the point of it. */
  const volume = set.parts.reduce((total, part) => {
    const partReps = parseNumber(part.reps);
    const partWeight = parseNumber(part.weightKg);
    if (partReps === null || partWeight === null || partWeight <= 0) return total;
    return total + partReps * partWeight;
  }, 0);

  const showRepeat = suggestion !== null
    && set.parts.length === 1
    && first?.reps === ''
    && first?.weightKg === '';

  return (
    <Card>
      <View style={styles.setHead}>
        <Animated.View
          style={[
            styles.setBadge,
            complete && styles.setBadgeDone,
            { transform: [{ scale: bounce }] },
          ]}
        >
          {complete ? (
            <CheckIcon size={13} color={colors.onAccent} weight="bold" />
          ) : (
            <Text style={styles.setBadgeText}>{index + 1}</Text>
          )}
        </Animated.View>

        <Text style={[styles.setTitle, complete && styles.setTitleDone]}>
          {words.title(number)}
        </Text>

        {/*
          Says the set holds more than one weight without reading the boxes.
          Drops, not parts: the first part is the set itself, and the next is
          labelled "Drop 1" below — so two parts are one drop.
        */}
        {dropped ? (
          <View style={styles.dropPill}>
            <Text style={styles.dropPillText}>{words.drops(set.parts.length - 1)}</Text>
          </View>
        ) : null}

        {volume > 0 ? (
          <Text style={styles.setVolume}>{t.workout.moved(t.format.kg(volume))}</Text>
        ) : null}
      </View>

      {/*
        In the corner, out of the row.

        It shared the header row with the badge, the title and the volume,
        so on a set with a long figure the bin drifted left and landed
        wherever the text happened to end. A corner is the same place on
        every card.
      */}
      <Pressable
        style={styles.setRemove}
        onPress={onRemove}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={words.remove(number)}
      >
        <TrashIcon size={14} color={colors.textFaint} />
      </Pressable>

      {set.parts.map((part, partIndex) => (
        <View key={partIndex}>
          {/*
            Only a drop announces itself. The first part *is* the set, so
            labelling it "Drop 1" would put a word on every card to describe
            the ordinary case.
          */}
          {partIndex > 0 ? (
            <View style={styles.dropHead}>
              <ArrowBendDownRightIcon size={13} color={colors.textFaint} />
              <Text style={styles.dropLabel}>{words.drop(partIndex)}</Text>
              <Pressable
                style={styles.dropRemove}
                onPress={() => onRemovePart(partIndex)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={words.removeDrop(partIndex, number)}
              >
                <XIcon size={12} color={colors.textFaint} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.setInputs}>
            <NumberBox
              label={words.repsBox}
              value={part.reps}
              placeholder="--"
              onChangeText={(text) => onChange(partIndex, 'reps', text)}
              accessibilityLabel={
                partIndex === 0
                  ? words.repsLabel(number)
                  : words.dropRepsLabel(number, partIndex)
              }
            />

            {bodyweight ? (
              <View style={styles.box}>
                <Text style={styles.boxLabel}>{words.loadBox}</Text>
                <Text style={styles.boxStaticValue}>{words.bodyweight}</Text>
              </View>
            ) : (
              <NumberBox
                label={words.loadBox}
                unit="kg"
                value={part.weightKg}
                placeholder={words.loadPlaceholder}
                prefix={added ? '+' : undefined}
                onChangeText={(text) => onChange(partIndex, 'weightKg', text)}
                accessibilityLabel={
                  partIndex === 0
                    ? words.loadLabel(number)
                    : words.dropLoadLabel(number, partIndex)
                }
              />
            )}
          </View>
        </View>
      ))}

      {/*
        The drop control, and why it is not "add set".

        Stripping a plate and going again without racking is one set with two
        pieces of work in it. Logged as two sets it claims a rest that never
        happened and makes a five-set session read as ten — so it lives inside
        the set, under the numbers it continues from.

        Hidden on a bodyweight exercise: there is no weight to drop to, and a
        second part at the same load is just more reps of the same set.
      */}
      {bodyweight ? null : (
        <Pressable
          style={styles.addDrop}
          onPress={onAddPart}
          accessibilityRole="button"
          accessibilityLabel={words.addDropLabel(number)}
        >
          <ArrowBendDownRightIcon size={13} color={colors.accent} />
          <Text style={styles.addDropLabel}>
            {dropped ? words.addAnotherDrop : words.addDrop}
          </Text>
        </Pressable>
      )}

      {showRepeat ? (
        <Pressable
          style={styles.repeat}
          onPress={onRepeat}
          accessibilityRole="button"
          accessibilityLabel={words.repeatLabel}
        >
          <ArrowUUpLeftIcon size={13} color={colors.accent} />
          <Text style={styles.repeatLabel}>
            {bodyweight
              ? words.repeatReps(suggestion.reps)
              : words.repeatLoad(suggestion.reps, t.format.kg(suggestion.weightKg))}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------------------ one box */

interface BoxProps {
  label: string;
  value: string;
  placeholder: string;
  prefix?: string;
  /** Sits after the number, inside the box — "kg". */
  unit?: string;
  onChangeText: (text: string) => void;
  accessibilityLabel: string;
}

/**
 * A labelled number input, on one line.
 *
 * The label lives inside the box because the alternative — a column header
 * over a grid of identical cells — puts the word and the thing it names far
 * enough apart that they have to be matched up by position. Here there is
 * nothing to match: the box says Reps and you type reps into it.
 *
 * **It reads left to right now rather than stacking.** The label sat above
 * the number, which made each box two lines tall and, with two of them side
 * by side, gave a set card two enormous panels for two small numbers. `Reps
 * 8` on one line is the same information in half the width, so the card stops
 * being the widest thing on the screen and a drop underneath it stays
 * readable.
 *
 * The unit goes inside, after the figure, for the same reason it does on the
 * body card: `40 kg` is one measurement, not a number with a caption.
 */
function NumberBox({
  label, value, placeholder, prefix, unit, onChangeText, accessibilityLabel,
}: BoxProps) {
  const styles = useStyles();

  const filled = parseNumber(value) !== null;
  return (
    <View style={[styles.box, filled && styles.boxFilled]}>
      <Text style={[styles.boxLabel, filled && { color: colors.accent }]}>
        {label}
      </Text>
      {prefix ? <Text style={styles.boxPrefix}>{prefix}</Text> : null}
      <TextInput
        style={styles.boxInput}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        // No amount can be negative — see `unsignedText`.
        onChangeText={(typed) => onChangeText(unsignedText(typed))}
        keyboardType="decimal-pad"
        returnKeyType="done"
        accessibilityLabel={accessibilityLabel}
      />
      {/*
        Only once there is a figure for it to belong to.

        The empty box already says `-- KG` in its placeholder, and drawing the
        unit as well put "-- KG kg" in front of someone who has not typed
        anything yet.
      */}
      {unit && filled ? <Text style={styles.boxUnit}>{unit}</Text> : null}
    </View>
  );
}


/** One set's input box, and the line of type inside it. Both fixed — see `box`. */
const BOX_HEIGHT = 46;
const BOX_ROW = 28;
/**
 * How wide the typed figure is, and how wide the word "Bodyweight" needs.
 *
 * Fixed rather than flexed, and that is the whole of §2. With `flex: 1` each
 * box took half the card whatever was in it, which pushed a right-aligned
 * two-digit number as far from its own label as the card allowed — `Rep :` at
 * one edge and `8` at the other, twice over, for four characters of data.
 * Sized to the figure, the label and the number read as one phrase.
 *
 * 56 holds three digits and the `-- KG` placeholder at this size. The French
 * "Poids du corps" takes two lines in 76, which the box's fixed height holds.
 */
const BOX_FIGURE = 56;
const BOX_WORD = 76;

const useStyles = makeStyles((t) => ({
  /* one set */
  setHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
  setBadge: {
    width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1,
    borderColor: t.colors.divider,
    backgroundColor: t.colors.inset,
  },
  setBadgeDone: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  setBadgeText: {
    ...typography.label,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  setTitle: { ...typography.row, fontWeight: '600', color: t.colors.textSecondary },
  setTitleDone: { color: t.colors.text },
  setVolume: {
    marginLeft: 'auto',
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  setRemove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* A set that holds more than one weight says so beside its number. */
  dropPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.accentMuted,
  },
  dropPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: t.colors.accent,
  },

  /* Each drop is indented under the part it continues from. */
  dropHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.sm,
  },
  dropLabel: {
    ...typography.cardLabel,
    fontSize: 11,
    letterSpacing: 1.1,
    color: t.colors.textFaint,
  },
  dropRemove: {
    marginLeft: 'auto',
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },

  addDrop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  addDropLabel: { ...typography.label, color: t.colors.accent },

  setInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    paddingTop: t.spacing.md,
  },
  /*
    Every box on a set is exactly this tall, and so is the row of type inside
    it.

    They used to size themselves to their contents, which was fine while both
    held a `TextInput` and broke the moment one of them did not: a bodyweight
    exercise put "Bodyweight" beside a number field and the two boxes came out
    different heights, so the card looked crooked on precisely the exercises
    that have no weight to type. Pinning the box and the row means the shape is
    the same whatever is standing in it — a number, a word, or nothing yet.
  */
  /*
    One line, not two.

    The label used to sit above the number, which made every box two lines
    tall — two of them side by side gave a set card two enormous panels for
    two small numbers, and the card became the widest thing on the screen.
    `Reps 8` reads the same in half the height.
  */
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: BOX_HEIGHT,
    gap: 6,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
  },
  boxFilled: { borderColor: t.colors.accent + '66', backgroundColor: t.colors.accentMuted },
  boxLabel: { ...typography.caption, fontSize: 13, fontWeight: '600', color: t.colors.textMuted },
  boxPrefix: { fontSize: 21, fontWeight: '600', color: t.colors.textMuted },
  boxInput: {
    width: BOX_FIGURE,
    height: BOX_ROW,
    padding: 0,
    /* Left, so the number starts where the label ends: `Rep : 8`, one phrase. */
    textAlign: 'left',
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  /* Inside the box, after the figure: `40 kg` is one measurement. */
  boxUnit: { ...typography.caption, fontSize: 13, fontWeight: '700', color: t.colors.accent },
  boxStaticValue: {
    width: BOX_WORD,
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.textSecondary,
  },

  repeat: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  repeatLabel: { ...typography.label, color: t.colors.accent },
}));
