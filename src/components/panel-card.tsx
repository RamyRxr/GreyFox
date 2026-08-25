import { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckIcon, PencilSimpleIcon } from 'phosphor-react-native';

import { Card } from './card';
import { colors, motion, spacing, typography } from '@/theme';

interface Props {
  title: string;
  /** Small line under the title — a total, a count. */
  subtitle?: string;
  children: ReactNode;
  /** Omit to render a card with no edit affordance at all. */
  editing?: boolean;
  /** True while a *different* panel is being edited. */
  dimmed?: boolean;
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
  title, subtitle, children, editing, dimmed, onToggleEdit,
  editLabel = 'Edit', doneLabel = 'Done',
}: Props) {
  return (
    <Card dimmed={dimmed}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>

      {children}

      {onToggleEdit ? (
        <AnimatedBar
          editing={!!editing}
          onPress={onToggleEdit}
          label={editing ? doneLabel : editLabel}
          accessibilityLabel={editing ? `${doneLabel} editing ${title}` : `${editLabel} ${title}`}
        />
      ) : null}
    </Card>
  );
}

/**
 * The edit bar.
 *
 * Its tint cross-fades rather than switching, so entering edit mode reads as
 * the panel settling into a different state instead of a flash. The icon
 * swaps at the midpoint, where the change is least noticeable.
 */
function AnimatedBar({
  editing, onPress, label, accessibilityLabel,
}: {
  editing: boolean;
  onPress: () => void;
  label: string;
  accessibilityLabel: string;
}) {
  const tint = useRef(new Animated.Value(editing ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(tint, {
      toValue: editing ? 1 : 0,
      duration: motion.normal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [editing, tint]);

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      <Animated.View
        style={[
          styles.bar,
          {
            backgroundColor: tint.interpolate({
              inputRange: [0, 1],
              outputRange: ['rgba(145,132,217,0)', colors.accentMuted],
            }),
          },
        ]}
      >
        {editing ? (
          <CheckIcon size={14} color={colors.accent} weight="bold" />
        ) : (
          <PencilSimpleIcon size={13} color={colors.textSecondary} />
        )}
        <Text style={[styles.barLabel, editing && styles.barLabelDone]}>{label}</Text>
      </Animated.View>
    </Pressable>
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
  barLabel: { ...typography.label, color: colors.textSecondary },
  barLabelDone: { color: colors.accent, fontWeight: '600' },
});
