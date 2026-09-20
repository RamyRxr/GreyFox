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
  /** A pushed page. Back arrow, at most one control. */
  | 'page'
  /** A creation flow. Close icon; the submit action stays anchored at the bottom. */
  | 'modal';

interface Props {
  variant: HeaderVariant;
  title: string;
  /** Supporting line under the title — "3 sessions this month", a breadcrumb. */
  subtitle?: string;
  /**
   * Consecutive-day count. Ignored outside `root` — the streak is a
   * tab-root concept and does not belong on a nested page.
   */
  streak?: number;
  /** At most one control, and only on `page`. */
  control?: ReactNode;
}

/**
 * Layout: a brand bar, then the page's identity centred beneath it.
 *
 *        [back]      logo      [streak]
 *                Today's workout
 *              Push Day · in progress
 *
 * The title is centred because it is the page's name, and a name belongs in
 * the middle rather than shoved against whichever side happens to be free.
 * Everything secondary sits underneath it, so the two never compete.
 */
export function ScreenHeader({ variant, title, subtitle, streak, control }: Props) {
  const router = useRouter();

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {/* Fixed-width side slots keep the logo optically centred whether or
            not a back button or streak badge is present. */}
        <View style={styles.side}>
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
        </View>

        <Logo size={20} />

        <View style={[styles.side, styles.sideRight]}>
          {variant === 'page' && control ? control : null}
          {variant === 'root' && streak !== undefined ? (
            <View style={styles.streak}>
              <FireIcon size={14} color={colors.gold} weight="fill" />
              <Text style={styles.streakText}>{streak}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
      ) : null}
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
  /*
    The top padding is the gap between the status bar and the first control,
    and 7 was not one. The back button landed about thirty points down a screen
    whose top twenty-four are already spoken for by the clock and the camera
    cut-out, so it read as pushed into the corner rather than placed there.
    The bar gives a little of it back below, so the title does not travel.
  */
  wrap: { paddingTop: spacing.lg, paddingBottom: spacing.sm, gap: 2 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  // Wide enough for the streak badge, so the logo stays centred either way.
  side: { width: 56, alignItems: 'flex-start' },
  sideRight: { alignItems: 'flex-end' },
  /*
    Drawn at 34 and touched at 54 through `hitSlop`. A back button wants to be
    small — it is the least interesting thing on the page — but it still has to
    be hittable by a thumb, and those are two different measurements.

    Bordered on all four sides, not just lifted along the top. A surface-on-
    background chip with one bright edge is almost invisible against this
    palette; the ring is what makes it read as a control.

    One colour all the way round. The top edge used to take `edgeHighlight`
    — a 5%-white wash meant for a card lifted off the background — and
    against `divider`, which is much lighter than either surface, that made
    the top the *darkest* line on the button rather than the brightest. Every
    back button looked notched along its top.
  */
  nav: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  title: { ...typography.title, color: colors.text, textAlign: 'center' },
  subtitle: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: colors.gold + '55',
  },
  streakText: { fontSize: 12.5, fontWeight: '600', color: colors.gold },
});
