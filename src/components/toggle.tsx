import { Switch } from 'react-native';

import { colors } from '@/theme';

interface Props {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label?: string;
}

/** The platform switch, wearing the app's colours. */
export function Toggle({ value, onValueChange, label }: Props) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      accessibilityLabel={label}
      trackColor={{ false: colors.inset, true: colors.accentMuted }}
      thumbColor={value ? colors.accent : colors.neutral600}
      ios_backgroundColor={colors.inset}
    />
  );
}
