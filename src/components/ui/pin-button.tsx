import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { PushPinIcon } from 'phosphor-react-native';

import { useStrings } from '@/i18n';
import { colors, makeStyles, springs } from '@/theme';

/** How far the pin tips over once it is stuck in. */
const PINNED_ROTATION = -45;

interface Props {
  pinned: boolean;
  onPress: () => void;
  /** Used for the accessibility label: "Pin Bench Press". */
  label: string;
}

/**
 * The pin toggle.
 *
 * The rotation is the whole idea: an upright pin is one you *could* stick in,
 * a tilted one is stuck. That reads instantly and without colour, which
 * matters because colour alone is not an accessible state indicator — someone
 * who cannot distinguish the accent fill still sees the angle change.
 *
 * It rotates on a spring rather than a timing, so a run of quick taps looks
 * like one pin being flicked back and forth instead of a queue of animations
 * playing out.
 */
export function PinButton({ pinned, onPress, label }: Props) {
  const styles = useStyles();
  const words = useStrings().ui.cardActions;

  /*
    Pulled out of the worklet rather than read inside it.

    A worklet captures what it closes over and Reanimated serialises that to
    the UI thread — closing over `colors` sends the whole palette across and
    ties the animation to a module binding it cannot see change. Two plain
    strings are the actual dependency, and naming them is what makes the
    re-capture on a theme change obvious instead of incidental.
  */
  const { inset, accent } = colors;

  const on = useSharedValue(pinned ? 1 : 0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    on.value = withSpring(pinned ? 1 : 0, springs.lively);
  }, [pinned, on]);

  const buttonStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      on.value,
      [0, 1],
      [inset, accent],
    ),
    transform: [{ scale: 1 - pressed.value * 0.12 }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(on.value, [0, 1], [0, PINNED_ROTATION])}deg` }],
  }));

  return (
    <Pressable
      onPress={onPress}
      // The visible button is 30px; the hit area is 30 + 12 on every side,
      // which clears the 44px minimum without the button looking oversized
      // next to a row of small controls.
      hitSlop={12}
      onPressIn={() => { pressed.value = withSpring(1, springs.snap); }}
      onPressOut={() => { pressed.value = withSpring(0, springs.lively); }}
      accessibilityRole="button"
      accessibilityState={{ selected: pinned }}
      accessibilityLabel={pinned ? words.unpin(label) : words.pin(label)}
    >
      <Animated.View style={[styles.button, buttonStyle]}>
        <Animated.View style={iconStyle}>
          <PushPinIcon
            size={15}
            color={pinned ? colors.onAccent : colors.textMuted}
            weight={pinned ? 'fill' : 'regular'}
          />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  button: {
    width: 30,
    height: 30,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
