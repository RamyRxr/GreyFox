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
}

/**
 * What you weigh, and how tall you are.
 *
 * **Weight is here because the gym cannot ask for it.** A set of pull-ups
 * moves your body, so its volume is reps times you — and the only honest
 * source for "you" is a number recorded on a day.
 *
 * **It shows the weight in force, not the weight typed today.** A reading
 * carries forward until it is replaced, so most days have no entry of their
 * own and the field would otherwise sit empty on a screen that knows
 * perfectly well what you weigh. See `weightTrend`.
 *
 * **Height sits beside it and behaves differently on purpose.** It is a
 * setting rather than a dated entry: an adult's height does not move. That
 * is also why it never touches the line underneath — congratulating someone
 * for typing their own height would be nonsense.
 */
export function BodyWeightCard({
  trend, onChange, heightM, onChangeHeight, history, date,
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

  return (
    <Card>
      {/*
        A line, not the word "Body".

        A section rule already says where you are. What the top of this card
        is for is the one thing the numbers below cannot say on their own —
        whether the figure you are looking at is current.
      */}
      <View style={styles.quote}>
        <Text style={styles.quoteText}>
          {mood === 'empty'
            ? 'Nothing here yet.'
            : mood === 'fresh'
              ? 'Logged today.'
              : `Set ${trend.daysSince} day${trend.daysSince === 1 ? '' : 's'} ago.`}
        </Text>
        <Text style={styles.quoteSub}>
          {mood === 'empty'
            ? 'Add your weight and height, and every bodyweight set starts counting.'
            : mood === 'fresh'
              ? 'Bodyweight sets are scored against this from here on.'
              : 'Up, down, or holding? Type the new one whenever you step on the scales.'}
        </Text>
      </View>

      <View style={styles.row}>
        <View style={styles.half}>
          <Measure
            value={trend.current === null ? '' : String(trend.current)}
            placeholder="—"
            unit="KG"
            onChange={onChange}
            accessibilityLabel="Weight in kilograms"
          />
          {/*
            Only once there is something to compare against. An arrow on a
            first weight would be pointing at nothing.
          */}
          {change !== null && change !== 0 ? (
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
          <Measure
            value={heightCm}
            placeholder="—"
            unit="CM"
            onChange={(cm) => onChangeHeight(cm === null ? null : cm / 100)}
            accessibilityLabel="Height in centimetres"
          />
        </View>
      </View>

      {/*
        Every weigh-in, newest first.

        **This is the proof, not decoration.** A weight carries forward, so
        the field above shows a figure on days it was never typed on — which
        makes it impossible to tell, from the card alone, whether the app is
        keeping each reading or overwriting one. The list is the only place
        that answers it, and the answer has to be visible: a past day scored
        against the wrong weight is silent, and the volume that follows from
        it looks exactly like progress.

        Newest first rather than oldest, because the useful question is what
        changed lately, and capped so a year of weigh-ins does not push the
        rest of Today off the screen.
      */}
      {history.length > 0 ? (
        <View style={styles.history}>
          <View style={styles.historyHead}>
            <Text style={styles.historyTitle}>Every weigh-in</Text>
            <Text style={styles.historyCount}>
              {history.length} recorded
            </Text>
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
 * One figure with its unit inside the box.
 *
 * The unit used to sit under the field, which made it read as a caption
 * about the number rather than as part of it. In the box, "82 KG" is one
 * thing you read at once.
 */
function Measure({
  value, placeholder, unit, onChange, accessibilityLabel,
}: {
  value: string;
  placeholder: string;
  unit: string;
  onChange: (next: number | null) => void;
  accessibilityLabel: string;
}) {
  const styles = useStyles();

  return (
    <View style={styles.box}>
      <TextField
        style={styles.input}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType="decimal-pad"
        onChangeText={(text) => {
          const trimmed = text.trim();
          if (trimmed.length === 0) return onChange(null);
          const parsed = Number(trimmed.replace(',', '.'));
          // A half-typed "1." is not a measurement yet, and neither is "abc".
          if (!Number.isFinite(parsed) || parsed <= 0) return;
          onChange(parsed);
        }}
        accessibilityLabel={accessibilityLabel}
      />
      <Text style={styles.unit}>{unit}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  quote: {
    alignItems: 'center',
    gap: 3,
    paddingTop: t.spacing.lg,
    paddingHorizontal: t.spacing.lg,
  },
  quoteText: { fontSize: 15, fontWeight: '600', color: t.colors.text },
  quoteSub: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textMuted,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: t.spacing.lg,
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
  rule: { width: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },
  half: { flex: 1, alignItems: 'center', gap: 6 },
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
    borderColor: t.colors.divider,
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
    number *and* its unit; shrinking one half of it to half the size says the
    unit is optional, and on a card whose whole content is one measurement
    that is the wrong emphasis. Still lighter than the figure, so the eye
    lands on the number first.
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
}));
