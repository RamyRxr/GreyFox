import { Text, View } from 'react-native';

import { makeStyles, typography } from '@/theme';

interface Props {
  icon?: React.ReactNode;
  title: string;
  /** One line explaining what to do about it. */
  hint?: string;
  action?: React.ReactNode;
}

/**
 * Shown wherever a list can legitimately be empty — which on a fresh install
 * is almost everywhere, since the exercise library starts empty by design.
 */
export function EmptyState({ icon, title, hint, action }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.wrap}>
      {icon}
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: t.spacing.xxl,
    gap: t.spacing.sm,
  },
  title: { ...typography.row, color: t.colors.textSecondary, textAlign: 'center' },
  hint: { ...typography.caption, color: t.colors.textMuted, textAlign: 'center' },
  action: { marginTop: t.spacing.sm, alignSelf: 'stretch' },
}));
