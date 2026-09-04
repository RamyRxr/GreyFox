import { useEffect } from 'react';
import { StyleSheet, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { PinIcon } from 'phosphor-react-native';

import { colors, spacing, radius } from '@/theme';

interface Props {
  isPinned: boolean;
  onPress: () => void;
  hitSlop?: number;
}

export function AnimatedPinButton({ isPinned, onPress, hitSlop = 8 }: Props) {
  const scale = useSharedValue(1);
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (isPinned) {
      // Spin animation
      rotation.value = withSpring(360, {
        damping: 8,
        mass: 1,
        stiffness: 100,
      });

      // Brief scale up
      scale.value = withSpring(1.2, {
        damping: 10,
        mass: 0.8,
        stiffness: 150,
      });

      // Return to normal scale
      setTimeout(() => {
        scale.value = withTiming(1, { duration: 150 });
      }, 200);
    } else {
      // Reset animations
      rotation.value = 0;
      scale.value = 1;
    }
  }, [isPinned]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${rotation.value}deg` },
    ],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        style={[
          styles.button,
          isPinned && styles.buttonPinned,
        ]}
        onPress={onPress}
        hitSlop={hitSlop}
      >
        <PinIcon
          size={18}
          color={isPinned ? colors.accent : colors.textMuted}
          weight={isPinned ? 'fill' : 'regular'}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.divider,
  },
  buttonPinned: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accent + '44',
  },
});
