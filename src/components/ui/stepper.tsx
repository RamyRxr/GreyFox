import { Pressable, Text, View } from 'react-native';
import { MinusIcon, PlusIcon } from 'phosphor-react-native';

import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  value: number;
  /** What the figure reads as — `1m30s`, `0h0m`. Formatted by the caller. */
  display: string;
  min: number;
  max: number;
  /** How much one press moves it. Rest steps 5s; a planned duration 10min. */
  step: number;
  onChange: (next: number) => void;
  /** Named in the button's accessibility label: "More rest", "Less rest". */
  label: string;
}

/**
 * A number you nudge, not one you type.
 *
 * **There is deliberately no text field in here.** It used to hold one, with
 * the buttons either side, and that is the worst of both: the keyboard covers
 * the card it is in, the value has to be parsed and clamped on every
 * keystroke, and a half-typed `1` is a legal rest of one second that the
 * timer will happily take. None of it earns its place for a value with a
 * known range and a natural increment — rest moves in fives, a planned
 * session in tens, and every value either wants is two or three presses away.
 *
 * Losing the field is also what lets the figure be a *formatted* one. A field
 * has to show something parseable, so a 90-second rest had to read `90` with
 * the unit beside it; the display here is free to say `1m30s`, which is how
 * anyone actually says it.
 *
 * Both buttons stay drawn at the ends of the range and go quiet rather than
 * disappearing, so the control never changes width under the thumb.
 */
export function Stepper({ value, display, min, max, step, onChange, label }: Props) {
  const styles = useStyles();
  const t = useStrings();

  const clamp = (next: number) => Math.min(Math.max(Math.round(next), min), max);
  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.button, atMin && styles.off]}
        hitSlop={8}
        onPress={atMin ? undefined : () => onChange(clamp(value - step))}
        accessibilityRole="button"
        accessibilityLabel={t.common.less(label)}
        accessibilityState={{ disabled: atMin }}
      >
        <MinusIcon size={15} color={colors.accent} weight="bold" />
      </Pressable>

      <Text style={styles.value} numberOfLines={1}>{display}</Text>

      <Pressable
        style={[styles.button, atMax && styles.off]}
        hitSlop={8}
        onPress={atMax ? undefined : () => onChange(clamp(value + step))}
        accessibilityRole="button"
        accessibilityLabel={t.common.more(label)}
        accessibilityState={{ disabled: atMax }}
      >
        <PlusIcon size={15} color={colors.accent} weight="bold" />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  button: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
  },
  /* Present but plainly inert at the ends, so the control keeps its width. */
  off: { opacity: 0.3 },
  /*
    Tabular figures, because this is a number being changed by a thumb: with
    proportional digits the text re-centres every time a 1 becomes a 2 and the
    whole control appears to twitch.
  */
  value: {
    flex: 1,
    textAlign: 'center',
    ...typography.row,
    fontSize: 17,
    fontWeight: '700',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
}));
