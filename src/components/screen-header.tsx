import { useRouter } from 'expo-router';
import { CaretLeftIcon, FireIcon, XIcon } from 'phosphor-react-native';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Logo } from './logo';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * Three header types, and only three.
 *
 * Before this, the top-right slot meant something different on almost every
 * screen — a streak flame, a segmented control, a "+", a lone chevron, or
 * nothing — and the eyebrow switched between date, breadcrumb and live status
 * with no rule. The variants below are the rule.
 */
export type HeaderVariant =
  /** A tab root. No back button, and the only place the streak flame appears. */
  | 'root'
  /** A pushed page. Back arrow, breadcrumb eyebrow, at most one control. */
  | 'page'
  /** A creation flow. Close icon; the submit action stays anchored at the bottom. */
  | 'modal';

interface Props {
  variant: HeaderVariant;
  /** Uppercase line above the title: a date on roots, a breadcrumb on pages. */
  kicker?: string;
  title: string;
  /**
   * Consecutive-day count. Ignored outside `root` — the streak is a
   * tab-root concept and does not belong on a nested page.
   */
  streak?: number;
  /** At most one control, and only on `page`. */
  control?: ReactNode;
}

export function ScreenHeader({ variant, kicker, title, streak, control }: Props) {
  const router = useRouter();

  return (
    <View>
      {/*
        A centred mark above every title.

        It does two jobs: it keeps the app's identity present on screens that
        are otherwise anonymous, and it gives the title somewhere to sit other
        than jammed against the status bar — which is what made the old headers
        feel cramped at the top of the screen.
      */}
      <View style={styles.brand}>
        <Logo size={20} />
      </View>

      <View style={styles.row}>
        {variant === 'page' ? (
          <NavButton onPress={() => router.back()} label="Go back">
            <CaretLeftIcon size={18} color={colors.neutral300} />
          </NavButton>
        ) : null}

        {variant === 'modal' ? (
          <NavButton onPress={() => router.back()} label="Close">
            <XIcon size={17} color={colors.neutral300} />
          </NavButton>
        ) : null}

        <View style={styles.titles}>
          {kicker ? <Text style={styles.kicker}>{kicker.toUpperCase()}</Text> : null}
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
        </View>

        {variant === 'page' && control ? control : null}

        {variant === 'root' && streak !== undefined ? (
          <View style={styles.streak}>
            <FireIcon size={15} color={colors.gold} weight="fill" />
            <Text style={styles.streakText}>{streak}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function NavButton({
  onPress, label, children,
}: {
  onPress: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.nav}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  nav: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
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
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: colors.gold + '55',
  },
  streakText: { fontSize: 13, fontWeight: '600', color: colors.gold },
});
