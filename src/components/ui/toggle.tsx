import { Switch } from 'react-native';

import { useTheme } from '@/theme';

interface Props {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label?: string;
  /**
   * Shown, but not operable.
   *
   * For a switch whose feature does not exist yet. A control that flips and
   * changes nothing is worse than one that plainly cannot be flipped: the
   * first teaches you the app is unreliable, the second tells you where you
   * are in its development.
   */
  disabled?: boolean;
}

/**
 * The platform switch, wearing the app's colours.
 *
 * **It reads the theme through `useTheme` rather than the static `colors`
 * export, and that is the whole reason this file is not a one-liner.**
 *
 * `Switch` takes colour *values*, not styles, so this was the one component in
 * the app with no `makeStyles` call in it — and `makeStyles` is what subscribes
 * a component to the theme. Without a subscription it did not re-render when
 * the scheme changed: it kept the palette it was last rendered with until
 * something else forced it to paint, which was usually the user toggling it.
 *
 * The symptom was bizarre enough to look like a platform bug. Switch to light
 * mode and every toggle looked right, because it had not repainted yet. Flip
 * one, and it repainted in the new scheme — correctly, but for the first time,
 * so the off state appeared to *break* on interaction.
 */
export function Toggle({ value, onValueChange, label, disabled }: Props) {
  const { colors } = useTheme();

  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, checked: value }}
      /*
        `inset` is the recessed token in both ramps — near-black under a dark
        surface, a real step below the page under a light one — so the off
        track reads as a groove either way rather than as a missing control.
      */
      trackColor={{ false: colors.inset, true: colors.accentMuted }}
      thumbColor={value ? colors.accent : colors.textMuted}
      ios_backgroundColor={colors.inset}
    />
  );
}
