import { Text, View } from 'react-native';

import { TextField } from './text-field';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  /** Printed inside the box, right after the number — "g", "kcal", "h". */
  unit: string;
  /**
   * How many digits the box should comfortably hold.
   *
   * Drives the width, because a box that fits a number and stops is the whole
   * point. Three is right for grams and hours; kcal wants four.
   */
  digits?: number;
  placeholder?: string;
  accessibilityLabel: string;
  /** Paints the number when it is out of range — over a day's budget, say. */
  invalid?: boolean;
}

/**
 * A number and its unit, in one box.
 *
 * The older shape across this app is a bordered box with its unit stranded
 * outside in a fixed-width column — `[ 24 ]  g`. That reads as two controls
 * where there is one, and the fixed column leaves a ragged gap after every
 * short unit. Worse, those boxes are sized by eye rather than by content, so a
 * field holding three digits ends up nearly as wide as one holding a name and
 * the row is mostly empty space.
 *
 * Here the unit lives inside the border and the number is right-aligned
 * against it, so the two read as a single value — `[ 24 g ]` — and the box is
 * only as wide as what it holds.
 *
 * **Used by the Hours and Nutrition targets in Settings.** The food form still
 * carries the older shape; it is the obvious next call site whenever that
 * screen is revisited.
 *
 * The width is computed rather than fixed because the unit is user-defined:
 * `kcal` needs visibly more room than `g`, and hardcoding one number for both
 * is what produced the ragged version this replaces.
 */
export function UnitInput({
  value, onChangeText, unit, digits = 3, placeholder = '—',
  accessibilityLabel, invalid = false,
}: Props) {
  const styles = useStyles();

  // Roughly: padding, then a tabular digit's width each, then the unit's.
  const width = 26 + digits * 11 + unit.length * 7;

  return (
    <View style={[styles.box, { width }, invalid && styles.boxInvalid]}>
      <TextField
        style={[styles.input, invalid && styles.inputInvalid]}
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        accessibilityLabel={accessibilityLabel}
      />
      <Text style={[styles.unit, invalid && styles.unitInvalid]}>{unit}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  boxInvalid: { borderColor: t.colors.warm },
  input: {
    flex: 1,
    ...typography.value,
    fontSize: 15,
    color: t.colors.text,
    // 42 rather than the 54 of a standalone field. This one sits inline beside
    // a label, where a full-height box towers over the text next to it.
    height: 42,
    paddingVertical: 0,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  inputInvalid: { color: t.colors.warm },
  unit: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  unitInvalid: { color: t.colors.warm },
}));
