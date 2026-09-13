import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

interface Props {
  /** What the thing is called. The largest text on the screen. */
  name: string;
  /** One line under it — the group, the equipment, what it is made of. */
  meta?: string;
  /** A chip at the end of the meta line, e.g. the measurement kind. */
  badge?: ReactNode;
}

/**
 * The name of the thing being read, at the top of its own content.
 *
 * **Not in the title bar.** A sheet header is chrome: it is one line tall, it
 * truncates, it sits between a back button and an edit button, and it is the
 * same size whether the thing is called "Dips" or "Incline Dumbbell Press".
 * Putting the name there makes the most important word on the screen the most
 * cramped one, and leaves the content beginning with a row of statistics for
 * something you have to look up to identify.
 *
 * Here it wraps, it is read before anything else, and the header goes back to
 * saying what *kind* of screen this is — which is what a header is for.
 */
export function DetailHero({ name, meta, badge }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.name}>{name}</Text>
      {meta || badge ? (
        <View style={styles.metaRow}>
          {meta ? <Text style={styles.meta} numberOfLines={2}>{meta}</Text> : null}
          {badge}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, paddingHorizontal: spacing.xs, paddingBottom: spacing.xs },
  name: {
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.7,
    lineHeight: 32,
    color: colors.text,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meta: { flex: 1, ...typography.row, color: colors.textSecondary, lineHeight: 19 },
});
