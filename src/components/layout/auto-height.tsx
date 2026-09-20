import { useState, type ReactNode } from 'react';
import { makeStyles } from '@/theme';
import { View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';

interface Props {
  children: ReactNode;
  /** How long a change of height takes. */
  duration?: number;
  style?: ViewStyle;
}

/**
 * A box that animates to whatever height its contents turn out to be.
 *
 * **Why this is not `layout={LinearTransition}`.** Reanimated's layout
 * animations animate a view's own frame, but Yoga has already laid the parent
 * out at the final size — so the card containing the view snaps to its new
 * height and the view grows inside it, which is the opposite of what you want.
 * Everything below on the screen jumps too, in one frame, while the thing that
 * caused the jump is still moving.
 *
 * Animating an explicit `height` instead puts the change *in* the layout: the
 * shadow tree is committed on every frame, so the card grows with its
 * contents and the rest of the screen slides along underneath.
 *
 * The contents are measured in normal flow once, then taken out of it — the
 * height comes from the animation after that, and the children are absolute so
 * they cannot drive it. The first measurement is applied without animating,
 * because a box that springs open on arrival is telling you something happened
 * when nothing did.
 */
export function AutoHeight({ children, duration = 300, style }: Props) {
  const styles = useStyles();

  const height = useSharedValue(0);
  const [measured, setMeasured] = useState(false);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    if (next <= 0) return;

    if (!measured) {
      height.value = next;
      setMeasured(true);
      return;
    }

    // Sub-pixel reflows are not events. Without this a font metric settling by
    // a third of a point would start a 300ms animation to nowhere.
    if (Math.abs(height.value - next) < 0.5) return;

    height.value = withTiming(next, {
      duration,
      // Decelerating: the box arrives at its new size rather than stopping at
      // it, which is what makes a resize read as one movement.
      easing: Easing.out(Easing.cubic),
    });
  };

  const animated = useAnimatedStyle(() => ({ height: height.value }));

  return (
    <Animated.View style={[styles.wrap, style, measured ? animated : null]}>
      <View onLayout={onLayout} style={measured ? styles.free : null}>
        {children}
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  /* Clipped, so contents taller than the current height do not spill while it
     is still closing. */
  wrap: { overflow: 'hidden' },
  /* Out of flow, so what is inside cannot fight the height being animated. */
  free: { position: 'absolute', top: 0, left: 0, right: 0 },
}));
