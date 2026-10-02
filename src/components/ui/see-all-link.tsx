import { Pressable, Text } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  onPress: () => void;
}

/**
 * "See all 12 templates ›" — the way from a preview into its full list.
 *
 * A link, not a button: it goes somewhere, it does not do anything, so it is
 * a line of text and a caret rather than a filled control. Gym and Foods &
 * Meals settings each had their own copy of it, under two names.
 */
export function SeeAllLink({ label, onPress }: Props) {
  const styles = useStyles();

  return (
    <Pressable
      style={styles.link}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.label}>{label}</Text>
      <CaretRightIcon size={13} color={colors.accent} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: t.spacing.sm,
  },
  label: { ...typography.label, fontWeight: '600', color: t.colors.accent },
}));
