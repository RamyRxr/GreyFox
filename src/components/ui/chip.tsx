import { Pressable, Text, View } from 'react-native';

import { makeStyles } from '@/theme';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
}

export function Chip({ label, selected, onPress, icon }: Props) {
  const styles = useStyles();

  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
    >
      {icon}
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  const styles = useStyles();

  return <View style={styles.row}>{children}</View>;
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  selected: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  label: { fontSize: 12.5, color: t.colors.textSecondary },
  selectedLabel: { color: t.colors.accent },
}));
