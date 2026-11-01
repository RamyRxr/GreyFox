import { Pressable, Text, View } from 'react-native';

import { KindIcon } from './kind-icon';
import { useStrings } from '@/i18n';
import { CARDIO_KINDS } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioKind } from '@/types';

interface Props {
  value: CardioKind;
  onChange: (kind: CardioKind) => void;
}

/**
 * Which calorie model an activity follows.
 *
 * Asked of every activity because the name cannot answer it: "Sand Beach
 * Running" is a run over rough ground, "Ride Bike" is cycling, and a ride
 * priced as a run is exactly the error the old flat estimate made. Four
 * choices, one per model in `lib/cardio-energy.ts`.
 *
 * What each is called, and the line on what it means for the estimate, are
 * the dictionary's (`t.cardio.kinds`).
 */
export function KindPicker({ value, onChange }: Props) {
  const styles = useStyles();
  const { labels, hints } = useStrings().cardio.kinds;

  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {CARDIO_KINDS.map((kind) => {
        const selected = kind === value;
        return (
          <Pressable
            key={kind}
            onPress={() => onChange(kind)}
            style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${labels[kind]}. ${hints[kind]}`}
          >
            <KindIcon kind={kind} size={20} color={selected ? colors.accent : colors.textSecondary} />
            <View style={styles.text}>
              <Text style={styles.name}>{labels[kind]}</Text>
              <Text style={styles.hint}>{hints[kind]}</Text>
            </View>
            <View style={[styles.radio, selected && styles.radioOn]}>
              {selected ? <View style={styles.radioDot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { gap: t.spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: 52,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  selected: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  pressed: { opacity: 0.75 },
  text: { flex: 1, gap: 1 },
  name: { ...typography.row, fontWeight: '600', color: t.colors.text },
  hint: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: t.colors.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: t.colors.accent },
  radioDot: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: t.colors.accent },
}));
