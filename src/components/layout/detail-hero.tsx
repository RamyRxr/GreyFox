import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { makeStyles, typography } from '@/theme';

interface Props {
  /** What the thing is called. The largest text on the screen. */
  name: string;
  /** One line under it — the group, the equipment, what it is made of. */
  meta?: string;
  /** A chip at the end of the meta line, e.g. the measurement kind. */
  badge?: ReactNode;
  /**
   * Centred, for a page whose whole subject is the one thing named here.
   *
   * Left is the default and right for most: a name above a list reads as
   * the list's heading, and headings align with what they head. An exercise
   * page is the exception — nothing on it is a list of other things, so the
   * name is the page rather than a label on it.
   */
  align?: 'left' | 'center';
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
export function DetailHero({ name, meta, badge, align = 'left' }: Props) {
  const styles = useStyles();

  const centred = align === 'center';
  return (
    <View style={[styles.wrap, centred && styles.wrapCentred]}>
      <Text style={[styles.name, centred && styles.nameCentred]}>{name}</Text>
      {meta || badge ? (
        <View style={[styles.metaRow, centred && styles.metaRowCentred]}>
          {meta ? (
            <Text
              style={[styles.meta, centred && styles.metaCentred]}
              numberOfLines={2}
            >
              {meta}
            </Text>
          ) : null}
          {badge}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: 6, paddingHorizontal: t.spacing.xs, paddingBottom: t.spacing.xs },
  name: {
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.7,
    lineHeight: 32,
    color: t.colors.text,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  meta: { flex: 1, ...typography.row, color: t.colors.textSecondary, lineHeight: 19 },

  wrapCentred: { alignItems: 'center', paddingTop: t.spacing.sm },
  /* Bigger as well as centred: it is the page, not a heading on it. */
  nameCentred: { fontSize: 31, lineHeight: 37, textAlign: 'center' },
  metaRowCentred: { justifyContent: 'center' },
  metaCentred: { flex: 0, textAlign: 'center' },
}));
