import { useEffect, useRef } from 'react';
import { StyleSheet, View, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';

import { colors, spacing, radius } from '@/theme';

interface Props {
  children: React.ReactNode;
  onDelete?: () => void;
  isDeleted?: boolean;
}

export function AnimatedExerciseCard({ children, onDelete, isDeleted = false }: Props) {
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(1);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isDeleted) {
      // Slide out to the right
      translateX.value = withTiming(400, {
        duration: 250,
        easing: Easing.out(Easing.cubic),
      });

      // Fade out
      opacity.value = withTiming(0, {
        duration: 250,
      });

      if (onDelete && timerRef.current) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        if (onDelete) onDelete();
      }, 250);
    } else {
      // Reset position and opacity
      translateX.value = 0;
      opacity.value = 1;

      if (timerRef.current) clearTimeout(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isDeleted]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
});
