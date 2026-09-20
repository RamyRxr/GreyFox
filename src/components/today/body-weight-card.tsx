import { StyleSheet, Text, View } from 'react-native';
import { ScalesIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { TextField } from '../ui/text-field';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  /** What was recorded for this day, or null if nothing was. */
  value: number | null;
  /** The weight in force on this day — what the gym would score against. */
  inForce: number;
  /** Whether `inForce` came from an earlier day rather than this one. */
  inherited: boolean;
  onChange: (kg: number | null) => void;
  /** How tall you are, in metres. Null until entered. */
  heightM: number | null;
  onChangeHeight: (metres: number | null) => void;
}

/**
 * What you weigh, and how tall you are.
 *
 * **Weight is here because the gym cannot ask for it.** A set of pull-ups
 * moves your body, so its volume is reps times you — and the only honest
 * source for "you" is a number recorded on a day, not one guessed at from a
 * profile field.
 *
 * **Height sits beside it and behaves differently on purpose.** It is a
 * setting rather than a dated entry: an adult's height does not move, so
 * versioning it would guard against a change that does not happen. It is
 * asked for here anyway because this is the card about your body, and
 * hunting through Settings for the other half of the same pair is worse than
 * the small inconsistency of one field being dated and one not.
 *
 * **Blank is not zero.** An empty field clears rather than recording nought.
 * A cleared weight falls back to the last one you did record, which is the
 * normal case — nobody weighs themselves daily — and the caption says which
 * is happening, because a number with no date on it is indistinguishable
 * from one you typed and forgot.
 */
export function BodyWeightCard({
  value, inForce, inherited, onChange, heightM, onChangeHeight,
}: Props) {
  const styles = useStyles();

  return (
    <Card>
      <CardLabel icon={<ScalesIcon size={12} color={colors.textMuted} />}>
        Body
      </CardLabel>

      {/*
        Two boxes sized to the number, not to half the card.

        The weight field used to be a wide box with the unit set small beside
        the digits, which left most of it empty and made "kg" look like a
        hint rather than the unit. The box is as wide as four characters
        need, the unit sits under the number at a size you can read, and both
        are centred so the pair reads as one figure.
      */}
      <View style={styles.row}>
        <Measure
          label="Weight"
          value={value === null ? '' : String(value)}
          placeholder={inForce > 0 ? String(inForce) : '—'}
          unit="KG"
          onChange={onChange}
        />

        <View style={styles.rule} />

        <Measure
          label="Height"
          value={heightM === null ? '' : String(heightM)}
          placeholder="1.75"
          unit="M"
          onChange={onChangeHeight}
        />
      </View>

      <Text style={styles.note}>
        {value !== null
          ? 'Bodyweight sets logged today are scored against this.'
          : inForce > 0 && inherited
            ? 'Still using the last weight you recorded. Type a new one whenever you step on the scales.'
            : 'Nothing recorded yet. Until there is, bodyweight sets count no load at all.'}
      </Text>
    </Card>
  );
}

/** One figure and its unit. Weight is dated, height is not — see the card. */
function Measure({
  label, value, placeholder, unit, onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  unit: string;
  onChange: (next: number | null) => void;
}) {
  const styles = useStyles();

  return (
    <View style={styles.measure}>
      <Text style={styles.measureLabel}>{label.toUpperCase()}</Text>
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
          accessibilityLabel={`${label} in ${unit === 'KG' ? 'kilograms' : 'metres'}`}
        />
      </View>
      <Text style={styles.unit}>{unit}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
    paddingTop: t.spacing.xs,
  },
  /* Splits the pair down the middle, the same rule the template form uses. */
  rule: { width: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },
  measure: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
    paddingVertical: t.spacing.sm,
  },
  measureLabel: {
    ...typography.cardLabel,
    fontSize: 11,
    letterSpacing: 1.2,
    color: t.colors.textMuted,
  },
  /* Four characters wide. A weight is never five. */
  box: {
    width: 96,
    height: 46,
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  input: {
    height: 44,
    padding: 0,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  /* Under the number and big enough to read as the unit, not as a caption. */
  unit: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: t.colors.accent,
  },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    lineHeight: 16,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.lg,
  },
}));
