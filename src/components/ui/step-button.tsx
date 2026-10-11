import { Pressable } from 'react-native';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import { colors, makeStyles } from '@/theme';

interface Props {
  direction: -1 | 1;
  onPress: () => void;
  disabled?: boolean;
  /** What the step goes to, for screen readers: "Previous week", "Older session". */
  label: string;
}

/**
 * The round caret that steps back or forward through history — a period on
 * Graphs, a day on Today's strip, a week on Cardio's, a session in gym history.
 *
 * Disabled, it stays where it is at a third of its strength instead of
 * disappearing, so the heading between the two arrows does not slide sideways
 * at the end of the history.
 */
export function StepButton({ direction, onPress, disabled = false, label }: Props) {
  const styles = useStyles();

  const Icon = direction === -1 ? CaretLeftIcon : CaretRightIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.step, disabled && styles.disabled]}
    >
      <Icon size={15} color={colors.textSecondary} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  step: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  disabled: { opacity: 0.3 },
}));
