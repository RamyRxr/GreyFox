import { ReactNode } from 'react';
import { Pressable, StyleProp, ViewStyle, type PressableProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { press, springs } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Props extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far to sink. Defaults to the button scale; rows should pass less. */
  scaleTo?: number;
  /** Dims as well as sinks. For controls with no fill of their own. */
  dim?: boolean;
}

/**
 * A Pressable that sinks slightly while held.
 *
 * Every control in the app used a bare `Pressable`, which on Android gives no
 * feedback at all until the navigation or the state change lands. That gap —
 * usually 100-300ms — is what makes an interface feel unresponsive even when
 * it is fast: the tap is registered, but nothing says so.
 *
 * The spring runs on the UI thread through Reanimated, so it stays smooth
 * while JavaScript is busy doing whatever the press asked for. That is the
 * whole reason to reach for Reanimated over the built-in `Animated` here: the
 * press feedback matters most precisely when the JS thread is blocked.
 *
 * Springs also retarget rather than restart, so a quick double tap does not
 * produce a visible hitch the way a re-triggered timing animation would.
 */
export function PressableScale({
  children, style, scaleTo = press.button, dim, onPressIn, onPressOut, ...rest
}: Props) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * (1 - scaleTo) }],
    opacity: dim ? 1 - pressed.value * 0.35 : 1,
  }));

  return (
    <AnimatedPressable
      style={[style, animatedStyle]}
      onPressIn={(event) => {
        // No spring on the way down: the sink should feel instant and
        // mechanical. The spring belongs on the release, which is the part
        // that reads as the control coming back to you.
        pressed.value = withSpring(1, springs.snap);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = withSpring(0, springs.lively);
        onPressOut?.(event);
      }}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
