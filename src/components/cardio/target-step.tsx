import { Pressable, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useStrings } from '@/i18n';
import { unsignedText, type TargetInput, type TargetKind } from '@/lib';
import { colors, makeStyles, motion, typography } from '@/theme';

/** In the order they are offered. Their names and hints are the dictionary's (`t.cardio.target`). */
const OPTIONS: readonly TargetKind[] = ['calories', 'distance', 'duration', 'none'];

interface Props {
  chosen: TargetKind | null;
  onChoose: (kind: TargetKind) => void;
  input: TargetInput;
  onChangeInput: (input: TargetInput) => void;
}

/**
 * The target step: four single-select options, and the one input the chosen
 * option needs, revealed beneath them.
 *
 * The window grows to fit the input rather than reserving room for it — the
 * frame animates its own height (`WindowFrame`'s layout transition), and the
 * input fades in as it arrives, so the growth reads as the option opening up.
 */
export function TargetStep({ chosen, onChoose, input, onChangeInput }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.target;

  return (
    <View style={styles.wrap}>
      <View style={styles.options} accessibilityRole="radiogroup">
        {OPTIONS.map((kind) => {
          const selected = kind === chosen;
          const option = words.options[kind];
          return (
            <Pressable
              key={kind}
              onPress={() => onChoose(kind)}
              style={({ pressed }) => [
                styles.option,
                selected && styles.optionSelected,
                pressed && styles.pressed,
              ]}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${option.name}. ${option.hint}`}
            >
              <View style={styles.optionText}>
                <Text style={styles.optionName}>{option.name}</Text>
                <Text style={styles.optionHint}>{option.hint}</Text>
              </View>
              <View style={[styles.radio, selected && styles.radioOn]}>
                {selected ? <View style={styles.radioDot} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {chosen !== null && chosen !== 'none' ? (
        <Animated.View
          key={chosen}
          entering={FadeIn.duration(motion.normal)}
          style={styles.inputSection}
        >
          {chosen === 'calories' ? (
            <BigInput
              value={input.kcal}
              onChange={(kcal) => onChangeInput({ ...input, kcal })}
              unit="kcal"
              placeholder="300"
              keyboard="number-pad"
              label={words.caloriesLabel}
            />
          ) : null}
          {chosen === 'distance' ? (
            <BigInput
              value={input.km}
              onChange={(km) => onChangeInput({ ...input, km })}
              unit="km"
              placeholder={`5${t.numbers.decimal}00`}
              keyboard="decimal-pad"
              label={words.distanceLabel}
            />
          ) : null}
          {chosen === 'duration' ? (
            <View style={styles.durationRow}>
              <BigInput
                value={input.hours}
                onChange={(hours) => onChangeInput({ ...input, hours })}
                unit="h"
                placeholder="0"
                keyboard="number-pad"
                label={words.hoursLabel}
              />
              <BigInput
                value={input.minutes}
                onChange={(minutes) => onChangeInput({ ...input, minutes })}
                unit="min"
                placeholder="30"
                keyboard="number-pad"
                label={words.minutesLabel}
              />
            </View>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

/**
 * One large number and its unit, with no box around it.
 *
 * The number is the whole input, so it is drawn at the size of a figure on a
 * card rather than a form field; the underline under it is the only chrome,
 * and it takes the accent while the number is valid enough to be typed into.
 */
function BigInput({
  value, onChange, unit, placeholder, keyboard, label,
}: {
  value: string;
  onChange: (text: string) => void;
  unit: string;
  placeholder: string;
  keyboard: 'number-pad' | 'decimal-pad';
  label: string;
}) {
  const styles = useStyles();

  return (
    <View style={styles.big}>
      <TextInput
        value={value}
        onChangeText={(text) => onChange(unsignedText(text))}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={keyboard}
        style={styles.bigInput}
        selectionColor={colors.accent}
        maxLength={6}
        accessibilityLabel={label}
      />
      <Text style={styles.bigUnit}>{unit}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.lg },
  options: { gap: t.spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: 56,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  optionSelected: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  pressed: { opacity: 0.75 },
  optionText: { flex: 1, gap: 2 },
  optionName: { ...typography.row, fontWeight: '600', color: t.colors.text },
  optionHint: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: t.colors.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: t.colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: t.colors.accent },
  inputSection: { alignItems: 'center', paddingVertical: t.spacing.md },
  durationRow: { flexDirection: 'row', gap: t.spacing.xxl },
  big: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: t.spacing.sm,
    borderBottomWidth: 2,
    borderBottomColor: t.colors.accent,
    paddingHorizontal: t.spacing.xs,
  },
  bigInput: {
    minWidth: 64,
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1,
    color: t.colors.text,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    padding: 0,
    backgroundColor: 'transparent',
  },
  bigUnit: { fontSize: 17, fontWeight: '600', color: t.colors.textMuted },
}));
