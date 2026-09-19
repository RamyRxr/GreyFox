import { StyleSheet, Text, View } from 'react-native';
import { ScalesIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { TextField } from '../ui/text-field';
import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  /** What was recorded for this day, or null if nothing was. */
  value: number | null;
  /** The weight in force on this day — what the gym would score against. */
  inForce: number;
  /** Whether `inForce` came from an earlier day rather than this one. */
  inherited: boolean;
  onChange: (kg: number | null) => void;
}

/**
 * What you weighed today.
 *
 * **Here because the gym cannot ask for it.** A set of pull-ups moves your
 * body, so its volume is reps times you — and the only honest source for
 * "you" is a number recorded on a day, not one guessed at from a profile
 * field. Today is where every other daily number is written, so it is where
 * this one belongs too.
 *
 * **Blank is not zero.** An empty field clears the day rather than recording
 * nought kilograms, and a cleared day falls back to the last one you did
 * record — which is the normal case, since nobody weighs themselves daily.
 * The caption says which of those is happening, because a number shown
 * without a date is indistinguishable from one you typed and forgot.
 */
export function BodyWeightCard({ value, inForce, inherited, onChange }: Props) {
  return (
    <Card>
      <CardLabel icon={<ScalesIcon size={12} color={colors.textMuted} />}>
        Body weight
      </CardLabel>

      <View style={styles.row}>
        <View style={styles.box}>
          <TextField
            style={styles.input}
            value={value === null ? '' : String(value)}
            placeholder={inForce > 0 ? String(inForce) : '—'}
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            onChangeText={(text) => {
              const trimmed = text.trim();
              if (trimmed.length === 0) return onChange(null);
              const parsed = Number(trimmed.replace(',', '.'));
              // A half-typed "8." is not a weight yet, and neither is "abc".
              if (!Number.isFinite(parsed) || parsed <= 0) return;
              onChange(parsed);
            }}
            accessibilityLabel="Body weight in kilograms"
          />
          <Text style={styles.unit}>kg</Text>
        </View>

        <Text style={styles.note}>
          {value !== null
            ? 'Bodyweight sets logged today are scored against this.'
            : inForce > 0 && inherited
              ? 'Still using the last weight you recorded. Type a new one whenever you step on the scales.'
              : 'Nothing recorded yet. Until there is, bodyweight sets count no load at all.'}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.xs,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    minWidth: 104,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  input: {
    flex: 1,
    height: 46,
    padding: 0,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...typography.label, fontSize: 13, color: colors.textMuted },
  note: {
    flex: 1,
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 16,
  },
});
