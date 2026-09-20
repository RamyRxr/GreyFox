import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { makeStyles, typography } from '@/theme';

interface Props {
  icon: ReactNode;
  title: string;
  /** What the control actually does, in a sentence or two. */
  body: string;
}

/**
 * One row of a "what the controls do" card: an icon, a name, what it does.
 *
 * Three settings screens each carried a byte-identical private copy of this,
 * which is how the Hours and Nutrition versions had already drifted apart in
 * their padding. The screens that use it all have the same problem to solve —
 * a row of unlabelled icons where the difference between archiving and
 * deleting is the single most important thing to understand — so they should
 * be answering it the same way.
 *
 * The title and the body are two sizes on purpose. `typography.label` and
 * `typography.caption` both resolve to 14pt regular, so left to the tokens a
 * heading and the paragraph under it come out identical and the card reads as
 * a wall of text.
 */
export function ControlLegend({ icon, title, body }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      <View style={styles.icon}>{icon}</View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  icon: {
    width: 30, height: 30, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  text: { flex: 1, gap: 3 },
  title: {
    ...typography.label,
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: t.colors.text,
  },
  body: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    lineHeight: 17.5,
  },
}));
