import { useRouter } from 'expo-router';
import { CaretLeftIcon, FireIcon, XIcon } from 'phosphor-react-native';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Logo } from './logo';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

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
  /**
   * Close the header with a rule.
   *
   * Every Settings page is the same shape — a way back, a name, a line
   * saying what the page is for, then a stack of cards — and without a rule
   * the name and the first card's own label ran together as one column of
   * centred text. The line says where the chrome stops and the page starts.
   *
   * A prop rather than something `page` always does: most pushed screens
   * open on a `DetailHero` naming their subject, and a rule directly above
   * that would separate a title from its own title.
   */
  divider?: boolean;
  /**
   * Back button and title on one line, left-aligned.
   *
   * The Settings section is nine pages of the same shape, and the centred
   * treatment cost two rows of height on every one of them: a bar holding a
   * back button and two empty side slots, then the name underneath it. On a
   * page that is a list of rows, that is a lot of chrome before the first
   * thing you came for.
   *
   * Centred stays the default everywhere else, and for a reason rather than
   * inertia — a pushed detail page is *about* the thing it names, and a
   * centred name reads as that thing's title. A settings page is not about
   * "General"; that is a label on a drawer.
   */
  inline?: boolean;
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
export function ScreenHeader({
  variant, title, subtitle, streak, control, divider, inline,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  const router = useRouter();

  if (inline) {
    return (
      <View style={[styles.wrap, styles.wrapInline, divider && styles.wrapRuled]}>
        <View style={styles.barInline}>
          {variant === 'page' ? (
            <NavButton onPress={() => router.back()} label={t.common.back}>
              <CaretLeftIcon size={18} color={colors.text} weight="bold" />
            </NavButton>
          ) : null}
          {variant === 'modal' ? (
            <NavButton onPress={() => router.back()} label={t.common.close}>
              <XIcon size={17} color={colors.text} weight="bold" />
            </NavButton>
          ) : null}

          <View style={styles.titlesInline}>
            <Text style={styles.titleInline} numberOfLines={1}>{title}</Text>
            {subtitle ? (
              <Text style={styles.subtitleInline} numberOfLines={2}>{subtitle}</Text>
            ) : null}
          </View>

          {control}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, divider && styles.wrapRuled]}>
      <View style={styles.bar}>
        {/* Fixed-width side slots keep the middle optically centred whether or
            not a back button or streak badge is present. */}
        {/*
          Full-strength ink, and bold.

          The glyph used to take `neutral300` — a raw ramp step, and the
          quietest thing that could still be called visible. That was a
          deliberate choice on the argument below that a back button is the
          least interesting thing on a page, and it was wrong about which
          thing that makes it: the least *interesting* control on a screen is
          still the one you reach for without looking, so it has to be found
          at a glance rather than read.

          `text` rather than `textSecondary`, because in the light ramp
          `textSecondary` is the same value `neutral300` already was — so the
          semantic swap alone would have changed nothing in the mode where
          this was reported. This is stronger in both.
        */}
        <View style={styles.side}>
          {variant === 'page' ? (
            <NavButton onPress={() => router.back()} label={t.common.back}>
              <CaretLeftIcon size={18} color={colors.text} weight="bold" />
            </NavButton>
          ) : null}
          {variant === 'modal' ? (
            <NavButton onPress={() => router.back()} label={t.common.close}>
              <XIcon size={17} color={colors.text} weight="bold" />
            </NavButton>
          ) : null}
        </View>

        {/*
          Branding on a tab root, nothing on a page.

          On a root the logo is the app introducing itself, which is what a
          tab bar's top-level screen is for. On a nested page it sat between a
          back button and an action doing neither job — a mark in the middle
          of a navigation bar, above a title that was already the page's name.
          Removing it lets the bar read as what it is: the way back, the name,
          and the one thing you can do here.
        */}
        {variant === 'root' ? <Logo size={28} /> : <View style={styles.middle} />}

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
      {/*
        Two lines, not one.

        A subtitle is the only place a screen can say what it is *for*, and at
        one line anything longer than about six words was cut off mid-sentence
        with an ellipsis — which is worse than not saying it. Every existing
        subtitle is short enough to be unaffected; the cap stays so a runaway
        string cannot push the page down.
      */}
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text>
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
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  /*
    The top padding is the gap between the status bar and the first control,
    and 7 was not one. The back button landed about thirty points down a screen
    whose top twenty-four are already spoken for by the clock and the camera
    cut-out, so it read as pushed into the corner rather than placed there.
    The bar gives a little of it back below, so the title does not travel.
  */
  wrap: { paddingTop: t.spacing.lg, paddingBottom: t.spacing.sm, gap: 2 },
  /*
    The rule under a Settings header, with room on both sides of it.

    Full-bleed to the screen's own padding rather than inset, so it reads as
    the edge of the header band rather than as an underline belonging to the
    subtitle.
  */
  wrapRuled: {
    paddingBottom: t.spacing.lg,
    marginBottom: t.spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.divider,
  },
  /* Less air above, because the whole header is one row now. */
  wrapInline: { paddingTop: t.spacing.sm },
  barInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
  },
  /* Takes the room between the back button and any control. */
  titlesInline: { flex: 1, minWidth: 0, gap: 1 },
  titleInline: { ...typography.title, color: t.colors.text },
  subtitleInline: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    lineHeight: 16,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: t.spacing.sm,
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
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /* Holds the centre open on a page, where the logo used to. */
  middle: { flex: 1 },
  title: { ...typography.title, color: t.colors.text, textAlign: 'center' },
  subtitle: {
    ...typography.caption,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: t.spacing.lg,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.goldMuted,
    borderWidth: 1,
    borderColor: t.colors.gold + '55',
  },
  streakText: { fontSize: 12.5, fontWeight: '600', color: t.colors.gold },
}));
