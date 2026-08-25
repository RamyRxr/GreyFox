import { ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { colors, motion, radius, spacing, typography } from '@/theme';

interface CardProps {
  children: ReactNode;
  /** Draws an accent outline — used to show a card is in edit mode. */
  highlighted?: boolean;
  style?: ViewStyle;
}

/**
 * Edit mode used to add a 1px border, which *grew* the card and shunted
 * everything below it down the screen — the jolt was the layout reflowing, not
 * a style choice. The border is always there now and only its colour changes,
 * so nothing moves; the colour and a faint tint cross-fade instead.
 */
export function Card({ children, highlighted, style }: CardProps) {
  const emphasis = useRef(new Animated.Value(highlighted ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(emphasis, {
      toValue: highlighted ? 1 : 0,
      duration: motion.normal,
      easing: Easing.out(Easing.cubic),
      // Colour cannot be driven natively; two interpolations on one card is
      // cheap, and the alternative is a border that pops.
      useNativeDriver: false,
    }).start();
  }, [highlighted, emphasis]);

  return (
    <Animated.View
      style={[
        styles.card,
        {
          borderColor: emphasis.interpolate({
            inputRange: [0, 1],
            outputRange: ['rgba(145,132,217,0)', colors.accent],
          }),
          backgroundColor: emphasis.interpolate({
            inputRange: [0, 1],
            outputRange: [colors.surface, '#282539'],
          }),
        },
        style,
      ]}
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
  return (
    <View style={styles.labelRow}>
      {icon}
      <Text style={styles.label} numberOfLines={1}>{children}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    // Always present, usually transparent: a border that appears on demand
    // changes the card's size and pushes the page around.
    borderWidth: 1,
    borderColor: 'transparent',
    // A single lighter pixel along the top edge implies a light source above
    // the screen. Cheaper and more consistent across platforms than a shadow,
    // which Android renders differently from iOS.
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: 9,
    paddingBottom: 5,
    paddingHorizontal: 12,
  },
  label: {
    ...typography.cardLabel,
    color: colors.textMuted,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  action: { marginLeft: 'auto' },
});
