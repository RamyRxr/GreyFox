import { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Text, View, ViewStyle } from 'react-native';

import { makeStyles, motion, typography } from '@/theme';

interface CardProps {
  children: ReactNode;
  /**
   * Fades this card back while another one is being edited.
   *
   * Recolouring the edited card fought with the top edge highlight and drew
   * attention to a border rather than to content. Dimming everything *else*
   * says the same thing without touching the card you are working in.
   */
  dimmed?: boolean;
  style?: ViewStyle;
}

/**
 * Edit mode used to add a 1px border, which *grew* the card and shunted
 * everything below it down the screen — the jolt was the layout reflowing, not
 * a style choice. The border is always there now and only its colour changes,
 * so nothing moves; the colour and a faint tint cross-fade instead.
 */
export function Card({ children, dimmed, style }: CardProps) {
  const styles = useStyles();

  const focus = useState(() => new Animated.Value(dimmed ? 1 : 0))[0];

  useEffect(() => {
    Animated.timing(focus, {
      toValue: dimmed ? 1 : 0,
      duration: motion.normal,
      easing: Easing.out(Easing.cubic),
      // Opacity is one of the two properties the native driver handles, so
      // this costs nothing on the JS thread.
      useNativeDriver: true,
    }).start();
  }, [dimmed, focus]);

  return (
    <Animated.View
      style={[
        styles.card,
        {
          opacity: focus.interpolate({ inputRange: [0, 1], outputRange: [1, 0.32] }),
        },
        style,
      ]}
      pointerEvents={dimmed ? 'none' : 'auto'}
    >
      {children}
    </Animated.View>
  );
}

interface CardLabelProps {
  children: ReactNode;
  icon?: ReactNode;
  /** Right-aligned control, typically an "Edit" link. */
  action?: ReactNode;
}

/**
 * The small uppercase heading inside a card.
 *
 * Uppercasing is done with `textTransform`, not by calling `String()` on the
 * children. An earlier version did the latter, which worked for a plain string
 * and printed `HOURS · ,18.0, H` the moment a value was interpolated into the
 * label — React hands you an array of children, and stringifying an array
 * inserts commas.
 */
export function CardLabel({ children, icon, action }: CardLabelProps) {
  const styles = useStyles();

  return (
    <View style={styles.labelRow}>
      {icon}
      <Text style={styles.label} numberOfLines={1}>{children}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    overflow: 'hidden',
    // A single lighter pixel along the top edge implies a light source above
    // the screen. Cheaper and more consistent across platforms than a shadow,
    // which Android renders differently from iOS.
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingTop: 9,
    paddingBottom: 5,
    paddingHorizontal: 12,
  },
  label: {
    ...typography.cardLabel,
    color: t.colors.textMuted,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  action: { marginLeft: 'auto' },
}));
