import { useRouter } from 'expo-router';
import { CaretLeftIcon, FireIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  /** Small uppercase line above the title. Always accent-coloured. */
  kicker?: string;
  title: string;
  /** Consecutive-day count. Shown on root screens only. */
  streak?: number;
  /** Renders a back button on the left. */
  back?: boolean;
  /** Optional control pinned to the right, replacing the streak. */
  action?: React.ReactNode;
}

export function ScreenHeader({ kicker, title, streak, back, action }: Props) {
  const router = useRouter();

  return (
    <View style={styles.row}>
      {back ? (
        <Pressable
          onPress={() => router.back()}
          style={styles.back}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <CaretLeftIcon size={18} color={colors.neutral300} />
        </Pressable>
      ) : null}

      <View style={styles.titles}>
        {kicker ? <Text style={styles.kicker}>{kicker.toUpperCase()}</Text> : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      {action}

      {streak !== undefined && !action ? (
        <View style={styles.streak}>
          <FireIcon size={15} color="#d9b784" weight="fill" />
          <Text style={styles.streakText}>{streak}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  back: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  titles: { flex: 1, gap: 2, minWidth: 0 },
  kicker: { ...typography.kicker, color: colors.accent },
  title: { ...typography.title, color: colors.text },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  streakText: { fontSize: 13, fontWeight: '600', color: colors.text },
});
