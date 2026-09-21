import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  icon?: ReactNode;
  /** Right-aligned value, e.g. a total for the section. */
  value?: string;
  /**
   * A control at the far right of the rule — the section's settings.
   *
   * Outside the centred label group on purpose: the label says what the
   * section is, and a button inside that group would read as part of the name.
   * At the end of the rule it reads as belonging to the section instead.
   */
  action?: ReactNode;
  /**
   * A line under the rule saying what the section is *for*.
   *
   * A label names a section; it does not explain why it is worth filling in.
   * Kept short and centred so it reads as a caption on the rule rather than as
   * the first line of the content below it.
   */
  caption?: string;
}

/**
 * A labelled rule between sections of a long screen.
 *
 * Home shows every domain on one page now, so it needs something stronger than
 * a gap to separate them — but weaker than a card, which would imply the
 * sections are peers of the cards inside them. A rule with the name set into
 * it does that: it reads as a chapter break rather than as another container.
 */
export function SectionDivider({ label, icon, value, action, caption }: Props) {
  const styles = useStyles();

  const rule = (
    <View style={styles.row}>
      <View style={styles.line} />
      <View style={styles.labelGroup}>
        {icon}
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        {value ? <Text style={styles.value}>{value}</Text> : null}
      </View>
      <View style={styles.line} />
      {action}
    </View>
  );

  if (!caption) return rule;

  return (
    <View style={styles.withCaption}>
      {rule}
      <Text style={styles.caption}>{caption}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.xs,
  },
  withCaption: { gap: 2 },
  caption: {
    ...typography.caption,
    fontSize: 14,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.xs,
  },
  line: { flex: 1, height: 1, backgroundColor: t.colors.divider },
  labelGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  /* Two points up and bold: a chapter break should read as one. */
  label: {
    ...typography.cardLabel,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: t.colors.textSecondary,
  },
  value: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
}));

/**
 * A break between two charts inside one card.
 *
 * `SectionDivider` above is a chapter break between sections of a *screen*,
 * and it is far too loud for this: it carries a name, and naming something
 * inside a panel that already has a name says the panel holds two sections
 * when it holds two views of one.
 *
 * So: a hairline with a mark set into the middle of it, and real air on both
 * sides. The two charts it separates were a few points apart and read as one
 * confused graphic — the space is doing most of the work here and the rule is
 * there to say the space is deliberate.
 *
 * Inset to the same 32 points the bars carry, so the rule starts where they
 * start rather than running past them to the card's edge.
 */
export function PanelDivider() {
  const panel = usePanelStyles();

  return (
    <View style={panel.wrap}>
      <View style={panel.line} />
      <View style={panel.mark} />
      <View style={panel.line} />
    </View>
  );
}

/*
  `makeStyles`, not a module-scope `StyleSheet.create`.

  It was the second one, and a `StyleSheet.create` at module scope is
  evaluated while the file is being imported — when `colors` is still the dark
  ramp. Both values below were therefore frozen dark, so in light mode this
  rule drew a near-black hairline and a near-black mark across a near-white
  card. Nothing said so, because a divider that is too dark still looks like a
  divider.
*/
const usePanelStyles = makeStyles((t) => ({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: 32,
    paddingVertical: t.spacing.lg,
  },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },
  /* A square on its corner: the smallest mark that does not read as dirt. */
  mark: {
    width: 5,
    height: 5,
    backgroundColor: t.colors.textFaint,
    transform: [{ rotate: '45deg' }],
  },
}));
