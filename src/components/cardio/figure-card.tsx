import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  /** The figure — a string, or a node such as the matrix clock. */
  value: ReactNode;
  /** Takes the whole row — the summary's Target card, above the four figures. */
  full?: boolean;
}

/**
 * One named figure, centred: the live window's four cards, the summary's and
 * the details window's info cards.
 *
 * The same card in all three places, so a distance reads the same while you
 * are running, when you have finished, and when you look back at it.
 */
export function FigureCard({ label, value, full }: Props) {
  const styles = useStyles();

  return (
    <View style={[styles.card, full && styles.full]} accessible accessibilityLabel={
      typeof value === 'string' ? `${label}, ${value}` : undefined
    }>
      <Text style={styles.label}>{label}</Text>
      {typeof value === 'string' ? (
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      ) : (
        value
      )}
    </View>
  );
}

/** Figure cards two to a row. */
export function FigureGrid({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.grid}>{children}</View>;
}

const useStyles = makeStyles((t) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  card: {
    flexGrow: 1,
    flexBasis: '47%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 70,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  full: { flexBasis: '100%' },
  label: {
    ...typography.cardLabel,
    fontSize: 11,
    color: t.colors.textMuted,
    textTransform: 'uppercase',
  },
  value: {
    ...typography.statValue,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
}));
