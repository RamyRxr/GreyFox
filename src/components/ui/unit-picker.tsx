import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckIcon, XIcon } from 'phosphor-react-native';

import { NUTRITION_UNITS } from './add-field-dialog';
import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  visible: boolean;
  /** The field being measured, named in the subtitle so the window has a subject. */
  label?: string;
  value: string;
  onPick: (unit: string) => void;
  onClose: () => void;
}

/**
 * Which unit a value is measured in — the four, laid out at once.
 *
 * This used to cycle: one tap on the chip in a cell stepped kcal → g → mg → L,
 * on the reasoning that a four-item list does not need a picker and a cell a
 * third of the screen wide has nowhere to put one. Both halves of that were
 * wrong in use. Cycling makes every choice a guess about how many taps away it
 * is, there is no way back if you overshoot, and — because each tap *writes* —
 * getting from kcal to L stores two units you never wanted along the way.
 *
 * The cell keeps its chip. The choosing happens here, where all four are
 * visible and exactly one tap is a decision.
 *
 * Small on purpose: this is one question with four answers, and a full window
 * for it would be a bigger gesture than the change it makes.
 */
export function UnitPicker({ visible, label, value, onPick, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.window}>
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text style={styles.title}>Measured in</Text>
              {label ? (
                <Text style={styles.subtitle} numberOfLines={1}>{label}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <XIcon size={15} color={colors.neutral300} />
            </Pressable>
          </View>

          {/*
            One line, one tap. The chosen unit carries a check rather than only
            a colour — on a row of four short words, colour alone is easy to
            read as "this one is highlighted" rather than "this one is set".
          */}
          <View style={styles.units}>
            {NUTRITION_UNITS.map((unit) => {
              const selected = unit === value;
              return (
                <Pressable
                  key={unit}
                  style={[styles.unit, selected && styles.unitOn]}
                  onPress={() => { onPick(unit); onClose(); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Measure in ${unit}`}
                >
                  {selected ? (
                    <CheckIcon size={11} color={colors.accent} weight="bold" />
                  ) : null}
                  <Text style={[styles.unitLabel, selected && styles.unitLabelOn]}>
                    {unit}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  window: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    borderRadius: radius.lg,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headText: { flex: 1, gap: 1 },
  title: { fontSize: 15.5, fontWeight: '600', letterSpacing: -0.2, color: colors.text },
  subtitle: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  close: {
    width: 30, height: 30, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  units: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  unit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  unitOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent },
  unitLabel: {
    ...typography.label,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  unitLabelOn: { color: colors.accent },
});
