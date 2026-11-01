import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { TimerIcon, XIcon } from 'phosphor-react-native';

import { useStrings } from '@/i18n';
import { useRestTimer } from '@/stores/rest-timer';
import { formatClock } from '@/lib';
import { colors, makeStyles, motion, typography } from '@/theme';

/**
 * A floating rest countdown.
 *
 * Settings has always carried a default rest duration, but no screen ever
 * showed it firing. This appears the moment a set is added and follows the
 * user across screens, because the timer already lives in a store rather than
 * in the set logger.
 *
 * It slides in rather than appearing, and it is dismissible — a countdown you
 * cannot get rid of is an irritation, not a feature.
 */
export function RestTimerChip() {
  const styles = useStyles();
  const t = useStrings();

  const remaining = useRestTimer((state) => state.remaining);
  const paused = useRestTimer((state) => state.paused);
  const duration = useRestTimer((state) => state.duration);
  const stop = useRestTimer((state) => state.stop);

  const enter = useState(() => new Animated.Value(0))[0];
  const visible = remaining !== null;

  useEffect(() => {
    Animated.timing(enter, {
      toValue: visible ? 1 : 0,
      duration: motion.normal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, enter]);

  if (!visible) return null;

  const fraction = duration > 0 ? remaining / duration : 0;

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          opacity: enter,
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          ],
        },
      ]}
      accessibilityLiveRegion="polite"
    >
      <TimerIcon size={15} color={paused ? colors.gold : colors.accent} />
      <Text style={styles.label}>{paused ? t.workout.paused : t.workout.rest.rest}</Text>
      <Text style={styles.time}>{formatClock(remaining)}</Text>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
      </View>

      <Pressable
        onPress={stop}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={t.workout.rest.stop}
      >
        <XIcon size={13} color={colors.textFaint} />
      </Pressable>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: 9,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
  label: { ...typography.caption, color: t.colors.textSecondary },
  time: {
    ...typography.row,
    color: t.colors.accent,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  track: {
    flex: 1,
    height: 3,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.bg,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: t.colors.accent, borderRadius: t.radius.pill },
}));
