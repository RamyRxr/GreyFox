import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, Text, View } from 'react-native';
import { LightningIcon } from 'phosphor-react-native';

import { useStrings } from '@/i18n';
import { colors, makeStyles, motion, typography } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  /** The number that was beaten, e.g. "80 kg". */
  value: string;
  /** What it beat, e.g. "Previous best 77.5 kg". */
  detail?: string;
  onDismiss: () => void;
}

/**
 * The personal-record moment.
 *
 * A PR is the single highest-leverage "this app is worth using" moment there
 * is, and previously it was a number quietly changing in a stat card. This is
 * a light burst behind the figure, a gold pulse, and a beat of stillness
 * before it can be dismissed.
 *
 * It auto-dismisses so it never becomes an obstacle between the user and the
 * next set — celebration should not cost a tap.
 */
export function Celebration({ visible, title, value, detail, onDismiss }: Props) {
  const styles = useStyles();
  const words = useStrings().today.celebration;

  const burst = useState(() => new Animated.Value(0))[0];
  const lift = useState(() => new Animated.Value(0))[0];

  /*
    The latest dismiss handler, read when the timer fires rather than captured
    when it was set.

    Callers pass an inline arrow, which is a new function on every render. As
    a dependency of the effect below, any re-render of the set logger while
    this was showing restarted the burst and pushed the auto-dismiss back
    another 2.6 seconds — so a screen that re-rendered often enough would never
    let it go. Keeping the handler out of the dependencies ties the animation
    to `visible` alone, which is the only thing that should start it.
  */
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!visible) return;

    burst.setValue(0);
    lift.setValue(0);
    Animated.parallel([
      Animated.timing(burst, {
        toValue: 1,
        duration: motion.celebrate,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(lift, {
        toValue: 1,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();

    const id = setTimeout(() => dismissRef.current(), 2600);
    return () => clearTimeout(id);
  }, [visible, burst, lift]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <View style={styles.center}>
          {/* The light behind the number: scales out and fades as it goes. */}
          <Animated.View
            style={[
              styles.burst,
              {
                opacity: burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.5, 0] }),
                transform: [
                  { scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.4] }) },
                ],
              },
            ]}
          />

          <Animated.View
            style={[
              styles.card,
              {
                opacity: lift,
                transform: [
                  { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
                ],
              },
            ]}
          >
            <View style={styles.badge}>
              <LightningIcon size={13} color={colors.gold} weight="fill" />
              <Text style={styles.badgeLabel}>{words.badge}</Text>
            </View>
            <Text style={styles.value}>{value}</Text>
            <Text style={styles.title}>{title}</Text>
            {detail ? <Text style={styles.detail}>{detail}</Text> : null}
          </Animated.View>
        </View>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  burst: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: t.colors.gold,
  },
  card: {
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingVertical: t.spacing.xxl,
    paddingHorizontal: 40,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.gold + '55',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.goldMuted,
    marginBottom: t.spacing.xs,
  },
  badgeLabel: { ...typography.cardLabel, fontSize: 12, color: t.colors.gold },
  value: { ...typography.hero, color: t.colors.gold, fontVariant: ['tabular-nums'] },
  title: { ...typography.row, color: t.colors.text },
  detail: { ...typography.caption, color: t.colors.textMuted },
}));
