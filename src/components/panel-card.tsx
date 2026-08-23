import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckIcon, PencilSimpleIcon } from 'phosphor-react-native';

import { Card } from './card';
import { colors, spacing, typography } from '@/theme';

interface Props {
  title: string;
  /** Small line under the title — a total, a count. */
  subtitle?: string;
  children: ReactNode;
  /** Omit to render a card with no edit affordance at all. */
  editing?: boolean;
  onToggleEdit?: () => void;
  /** Overrides the default "Edit" / "Done" wording. */
  editLabel?: string;
  doneLabel?: string;
}

/**
 * A titled panel with its edit control at the foot.
 *
 * The pattern the app kept re-inventing: a small uppercase label in the
 * top-left and an "Edit" link crammed into the top-right, which made the
 * card's name the least prominent thing on it and put a text link where a
 * button belonged.
 *
 * Here the title leads — centred, large — and the edit control is a full-width
 * bar at the bottom, so it reads as an action on the whole panel rather than
 * on whatever happens to sit beside it. Once editing, the same bar becomes
 * Done, which is the only way out.
 */
export function PanelCard({
  title, subtitle, children, editing, onToggleEdit, editLabel = 'Edit', doneLabel = 'Done',
}: Props) {
  return (
    <Card highlighted={editing}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

      {children}

      {onToggleEdit ? (
        <Pressable
          style={[styles.bar, editing && styles.barDone]}
          onPress={onToggleEdit}
          accessibilityRole="button"
          accessibilityLabel={editing ? `${doneLabel} editing ${title}` : `${editLabel} ${title}`}
        >
          {editing ? (
            <CheckIcon size={14} color={colors.accent} weight="bold" />
          ) : (
            <PencilSimpleIcon size={13} color={colors.textSecondary} />
          )}
          <Text style={[styles.barLabel, editing && styles.barLabelDone]}>
            {editing ? doneLabel : editLabel}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    alignItems: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: 2,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.text,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  barDone: { backgroundColor: colors.accentMuted },
  barLabel: { ...typography.label, color: colors.textSecondary },
  barLabelDone: { color: colors.accent, fontWeight: '600' },
});
