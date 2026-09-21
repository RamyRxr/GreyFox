import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CaretDownIcon, CaretUpIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { TextField } from '../ui/text-field';
import { formatDayLabel, weightMood, type BodyWeightLog, type WeightTrend } from '@/lib';
import { colors, dataPalette, makeStyles, typography } from '@/theme';

interface Props {
  /** The weight in force, the one before it, and how old it is. */
  trend: WeightTrend;
  onChange: (kg: number | null) => void;
  /** How tall you are, in **metres** — stored canonical, shown in cm. */
  heightM: number | null;
  onChangeHeight: (metres: number | null) => void;
  /** Every weigh-in ever recorded, oldest first. */
  history: BodyWeightLog[];
  /** The day being looked at, so "today" can be marked in the list. */
  date: string;
  /** Whether the section's edit button is on. The parent owns it. */
  editing: boolean;
}

/**
 * What you weigh, and how tall you are.
 *
 * **Weight is here because the gym cannot ask for it.** A set of pull-ups
 * moves your body, so its volume is reps times you — and the only honest
 * source for "you" is a number recorded on a day.
 *
 * ## It reads, it does not ask
 *
 * Both figures used to be live text fields, permanently. That is the wrong
 * default for a number you change once a week and read every day: the screen
 * looked like a form waiting to be filled in, a stray tap put a keyboard over
 * the page, and backspacing through 82 to type 81 wrote 8, then nothing, then
 * 8 again on the way past — three real entries for one edit.
 *
 * So the resting state is a *reading* — the figure, the change since last
 * time, then the height — and the fields only exist while the section's edit
 * button is on.
 *
 * The one exception is a body that has never been weighed. There is nothing
 * to read then, so the fields open themselves: the first useful thing this
 * card can do is ask.
 *
 * ## The arrows appear on the second reading, not the first
 *
 * A first weight has nothing to compare against, and an arrow pointing at
 * nothing is worse than no arrow. From the second reading on they show for
 * *every* day that weight is in force, not only the day it was typed —
 * because "down 1 kg" is a fact about where you are, not an event that
 * happened on Tuesday.
 *
 * **Height sits beside it and behaves differently on purpose.** It is a
 * setting rather than a dated entry: an adult's height does not move. That is
 * also why it never touches the line above — congratulating someone for
 * typing their own height would be nonsense.
 */
export function BodyWeightCard({
  trend, onChange, heightM, onChangeHeight, history, date, editing,
}: Props) {
  const styles = useStyles();
  const mood = weightMood(trend);

  /*
    Metres in the column, centimetres in the field.

    One canonical unit stored and converted only for display — the rule in
    docs/principles.md, and the reason this is a display concern rather than a
    migration. Nobody says "one point seven five metres" about themselves.
  */
  const heightCm = heightM === null ? '' : String(Math.round(heightM * 100));
  const weightText = trend.current === null ? '' : String(trend.current);

  /*
    Slot 3 of the data palette, not a new green.

    Up and down need to be told apart at a glance and `warm` already means
    the downward one. Reaching for the data palette rather than inventing a
    token keeps the chrome's four meanings — active, achieved, destructive,
    today — from growing a fifth.
  */
  const gain = dataPalette[2];

  const change = trend.current !== null && trend.previous !== null
    ? Number((trend.current - trend.previous).toFixed(1))
    : null;

  /* Nothing recorded yet means there is nothing to read, so it asks instead. */
  const showFields = editing || trend.current === null;

  /*
    What is in the boxes while they are open, which is not the same thing as
    what is stored.

    **The field used to be driven straight off the stored value, and that made
    editing one destructive.** Backspacing through 82 to type 81 sent `8`, then
    an empty string, then `8` again — three writes for one edit, and the empty
    one deleted the day's row, at which point the carried-forward weight from
    last week appeared in the box underneath the cursor. Typing then continued
    from *that*.

    A draft separates the two: the box holds whatever has been typed, and the
    store is written only when the text is a whole number. Clearing the field
    is still allowed to mean "remove this weigh-in", but it waits for the
    field to be left rather than firing on the keystroke that passes through
    empty on the way to a new value.

    The draft lives in `Measure`, one per field, and is seeded at mount. The
    fields are only on screen while the section is being edited, so closing it
    unmounts them and the next open starts from the stored value again — which
    is the reset, for free, with no effect to get wrong.
  */

  return (
    <Card>
      {/*
        A line, not the word "Body".

        A section rule already says where you are. What the top of this card is
        for is the one thing the numbers below cannot say on their own —
        whether the figure you are looking at is current, and what to do about
        it if it is not.
      */}
      <View style={styles.quote}>
        <Text style={styles.quoteText}>
          {mood === 'empty'
            ? 'Add your weight and height, to start following your progress.'
            : mood === 'fresh'
              ? 'Nice, keep updating your weight value to get better tracking of your progress.'
              : `Your last weight update was ${trend.daysSince} day${trend.daysSince === 1 ? '' : 's'} ago — enter the new one to notice the progress.`}
        </Text>
      </View>

      <View style={styles.row}>
        <View style={styles.half}>
          {showFields ? (
            <Measure
              stored={weightText}
              unit="KG"
              onCommit={onChange}
              accessibilityLabel="Weight in kilograms"
            />
          ) : (
            <Reading value={String(trend.current)} unit="KG" />
          )}

          {/*
            Only once there is something to compare against. See the note on
            the component for why this is the second reading and not the first.

            A change of exactly zero still shows. "Same as last time" is a
            reading about where you are, and hiding it makes the arrows appear
            and disappear as the number happens to repeat — which looks like
            the card losing track rather than like a weight holding steady.
          */}
          {change !== null ? (
            <View style={styles.change}>
              <View style={styles.arrows}>
                <CaretUpIcon
                  size={13}
                  weight="fill"
                  color={change > 0 ? gain : colors.textFaint}
                />
                <CaretDownIcon
                  size={13}
                  weight="fill"
                  color={change < 0 ? colors.warm : colors.textFaint}
                />
              </View>
              <Text style={styles.changeText}>
                {change > 0 ? '+' : ''}{change} kg
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.rule} />

        <View style={styles.half}>
          {showFields ? (
            <Measure
              stored={heightCm}
              unit="CM"
              onCommit={(cm) => onChangeHeight(cm === null ? null : cm / 100)}
              accessibilityLabel="Height in centimetres"
            />
          ) : (
            <Reading value={heightCm === '' ? '—' : heightCm} unit="CM" />
          )}
        </View>
      </View>

      {/*
        Every weigh-in, newest first.

        **This is the proof, not decoration.** A weight carries forward, so the
        figure above shows on days it was never typed on — which makes it
        impossible to tell, from the card alone, whether the app is keeping
        each reading or overwriting one. The list is the only place that
        answers it, and the answer has to be visible: a past day scored against
        the wrong weight is silent, and the volume that follows from it looks
        exactly like progress.
      */}
      {history.length > 0 ? (
        <View style={styles.history}>
          <View style={styles.historyHead}>
            <Text style={styles.historyTitle}>Every weigh-in</Text>
            <Text style={styles.historyCount}>{history.length} recorded</Text>
          </View>

          {[...history].reverse().slice(0, HISTORY_SHOWN).map((entry, index, shown) => {
            const before = shown[index + 1];
            const delta = before ? Number((entry.kg - before.kg).toFixed(1)) : null;
            return (
              <View key={entry.entryDate} style={styles.historyRow}>
                <Text
                  style={[
                    styles.historyDate,
                    entry.entryDate === date && styles.historyDateNow,
                  ]}
                >
                  {formatDayLabel(entry.entryDate)}
                </Text>
                <Text style={styles.historyKg}>{entry.kg} kg</Text>
                <Text
                  style={[
                    styles.historyDelta,
                    delta !== null && delta > 0 && { color: gain },
                    delta !== null && delta < 0 && { color: colors.warm },
                  ]}
                >
                  {delta === null || delta === 0 ? '—' : `${delta > 0 ? '+' : ''}${delta}`}
                </Text>
              </View>
            );
          })}

          {history.length > HISTORY_SHOWN ? (
            <Text style={styles.historyMore}>
              and {history.length - HISTORY_SHOWN} older
            </Text>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

/** How many weigh-ins the card shows before it starts saying "and N older". */
const HISTORY_SHOWN = 5;

/**
 * A figure being read. The resting state of both halves.
 *
 * The unit sits on the same line as the number, on its baseline, because a
 * measurement is one thing: "82 KG", not "82" with a label attached to it.
 */
function Reading({ value, unit }: { value: string; unit: string }) {
  const styles = useStyles();

  return (
    <View style={styles.reading}>
      <Text style={styles.readingValue}>{value}</Text>
      <Text style={styles.unit}>{unit}</Text>
    </View>
  );
}

/**
 * A figure being changed. Only on screen while the section is being edited.
 *
 * The unit is inside the box and on the input's baseline, so moving between
 * reading and editing moves the number rather than rearranging the card.
 */
function Measure({
  stored, unit, onCommit, accessibilityLabel,
}: {
  /** The saved figure, as text. Seeds the box; does not drive it afterwards. */
  stored: string;
  unit: string;
  /** A finished measurement, or null to clear the entry. */
  onCommit: (next: number | null) => void;
  accessibilityLabel: string;
}) {
  const styles = useStyles();

  /*
    Seeded once, at mount, and owned here from then on.

    This is the whole of the fix described on the card above: the box shows
    what has been typed, not what has been saved, so a keystroke that leaves
    the text temporarily meaningless — the empty string you pass through on
    the way from 82 to 81 — cannot be answered by the stored value jumping
    into the field under the cursor.
  */
  const [text, setText] = useState(stored);

  return (
    <View style={styles.box}>
      <TextField
        style={styles.input}
        value={text}
        placeholder="—"
        placeholderTextColor={colors.textFaint}
        keyboardType="decimal-pad"
        onChangeText={(next) => {
          setText(next);
          const parsed = parseMeasure(next);
          if (parsed !== null) onCommit(parsed);
        }}
        /*
          Clearing the field is allowed to mean "remove this", but only once
          you have left it — never on the keystroke that passes through empty.
        */
        onBlur={() => { if (text.trim() === '') onCommit(null); }}
        accessibilityLabel={accessibilityLabel}
      />
      <Text style={styles.unit}>{unit}</Text>
    </View>
  );
}

/**
 * A typed measurement, or null while it is not one yet.
 *
 * A half-typed `1.` is not a number and neither is an empty box — both have to
 * be *typeable* without the store hearing about them, which is the whole point
 * of the draft above.
 */
function parseMeasure(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) return null;
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

const useStyles = makeStyles((t) => ({
  quote: {
    alignItems: 'center',
    gap: 3,
    paddingTop: t.spacing.lg,
    paddingHorizontal: t.spacing.lg,
  },
  quoteText: {
    fontSize: 15,
    fontWeight: '600',
    color: t.colors.text,
    textAlign: 'center',
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: t.spacing.lg,
  },
  rule: { width: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },
  half: { flex: 1, alignItems: 'center', gap: 6 },

  /* --- resting: a figure and its unit, one line --- */
  reading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
    height: 52,
  },
  readingValue: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },

  /* --- editing: the same figure, in a box --- */
  box: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
    width: 128,
    height: 52,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.accent,
  },
  input: {
    height: 50,
    padding: 0,
    minWidth: 52,
    textAlign: 'right',
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  /*
    Reads as part of the figure, not as a footnote to it.

    At 13pt beside a 25pt number the unit looked like a superscript — "82"
    with something small attached, rather than "82 KG". A measurement is the
    number *and* its unit. Still lighter than the figure, so the eye lands on
    the number first.
  */
  unit: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: t.colors.accent,
  },

  change: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  /* Both arrows always drawn; the one that happened is the one with colour. */
  arrows: { flexDirection: 'row', alignItems: 'center', gap: -2 },
  changeText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },

  /* --- every weigh-in --- */
  history: {
    gap: 2,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
    paddingTop: t.spacing.md,
  },
  historyHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  historyTitle: { ...typography.cardLabel, letterSpacing: 1.1, color: t.colors.textMuted },
  historyCount: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: 3,
  },
  historyDate: { flex: 1, ...typography.caption, color: t.colors.textSecondary },
  /* The day being looked at, so the list locates you in it. */
  historyDateNow: { color: t.colors.accent, fontWeight: '700' },
  historyKg: {
    ...typography.row,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  historyDelta: {
    width: 44,
    textAlign: 'right',
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  historyMore: { ...typography.caption, fontSize: 12, color: t.colors.textFaint, paddingTop: 4 },
}));
