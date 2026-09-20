import { Text, View } from 'react-native';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  value: string;
  label: string;
  /** Tints the value, used to mark the primary figure in a row of tiles. */
  accent?: boolean;
}

/**
 * A single large number with a caption. Used in rows of three across the
 * stats screens and the live recording screen.
 *
 * Tabular figures matter here — several of these update in place while a
 * recording runs, and proportional digits make the number visibly jitter.
 */
export function StatTile({ value, label, accent }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.tile}>
      <Text style={[styles.value, accent && { color: colors.accent }]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

export function StatRow({ children }: { children: React.ReactNode }) {
  const styles = useStyles();

  return <View style={styles.row}>{children}</View>;
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', gap: t.spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.md,
    paddingVertical: t.spacing.md,
    gap: 3,
  },
  value: {
    fontSize: 19,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  label: { ...typography.caption, color: t.colors.textMuted },
}));
