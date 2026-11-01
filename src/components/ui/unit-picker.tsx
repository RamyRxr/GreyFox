import { Modal, Pressable, Text, View } from 'react-native';
import { CheckIcon, XIcon } from 'phosphor-react-native';

import { NUTRITION_UNITS } from './add-field-dialog';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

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
  const styles = useStyles();
  const t = useStrings();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.window}>
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text style={styles.title}>{t.ui.unit.title}</Text>
              {label ? (
                <Text style={styles.subtitle} numberOfLines={1}>{label}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
            >
              <XIcon size={15} color={colors.text} weight="bold" />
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
                  accessibilityLabel={t.ui.unit.measureIn(unit)}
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

const useStyles = makeStyles((t) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    paddingHorizontal: t.spacing.xl,
  },
  window: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.sm,
  },
  headText: { flex: 1, gap: 1 },
  title: { fontSize: 15.5, fontWeight: '600', letterSpacing: -0.2, color: t.colors.text },
  subtitle: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  close: {
    width: 30, height: 30, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  units: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.lg,
  },
  unit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  unitOn: { backgroundColor: t.colors.accentMuted, borderColor: t.colors.accent },
  unitLabel: {
    ...typography.label,
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.textSecondary,
  },
  unitLabelOn: { color: t.colors.accent },
}));
