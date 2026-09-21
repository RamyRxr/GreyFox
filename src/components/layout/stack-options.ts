import { DarkTheme, DefaultTheme, type Stack, type Theme } from 'expo-router';
import type { ComponentProps } from 'react';

import { darkColors, lightColors, useTheme, type ColorScheme } from '@/theme';

/**
 * The navigator's own colours.
 *
 * **This is what the white flash was.** Nothing installed a navigation
 * theme, so React Navigation used `DefaultTheme`, whose `background` is very
 * nearly white. `contentStyle` paints a screen's *content*; the card and the
 * container behind it are painted from the theme — and during a push or a
 * pop that background is exactly what is visible in the gap between two
 * screens. Going back showed it longest, because the screen being revealed
 * mounts after the animation starts.
 *
 * Built from `DarkTheme` rather than written out, so a future version of
 * React Navigation adding a colour does not leave it undefined here.
 */
export function navigationTheme(scheme: ColorScheme): Theme {
  const base = scheme === 'light' ? DefaultTheme : DarkTheme;
  const ramp = scheme === 'light' ? lightColors : darkColors;

  return {
    ...base,
    colors: {
      ...base.colors,
      background: ramp.bg,
      card: ramp.bg,
      text: ramp.text,
      border: ramp.divider,
      primary: ramp.accent,
      notification: ramp.warm,
    },
  };
}

type ScreenOptions = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

/**
 * How every pushed page in the app arrives and leaves.
 *
 * **One object, imported by all five tab stacks.** They were five identical
 * copies of `headerShown` and a background colour, none of which said
 * anything about motion — so every push used whatever the platform happened
 * to do, which on Android is an abrupt cut that makes opening a page look
 * like the screen was replaced rather than travelled to.
 *
 * `slide_from_right` because that is what the back caret in `SheetFrame`
 * and `ScreenHeader` already promises: the new page came from the right, and
 * going back sends it there. A fade would leave that caret pointing at
 * nothing in particular.
 *
 * 260ms is a shade over `motion.normal`. A push moves the whole screen, and
 * the distance is the reason it needs slightly longer than a card unfolding
 * — under about 200 the slide reads as a flicker, over about 350 it starts
 * costing you time on a screen you open twenty times a day.
 *
 * **The background is deliberately not here.** It used to be, and being here
 * is what froze it to the dark ramp — see `useStackScreenOptions` below,
 * which is where it lives now. What is left in this object is everything that
 * is the same in both schemes, which is why it can still be a plain constant.
 */
const BASE_SCREEN_OPTIONS = {
  headerShown: false,
  animation: 'slide_from_right',
  animationDuration: 260,
  /*
    Lets an Android back-swipe drag the page rather than snapping it. The
    gesture is how people leave a pushed screen, and one that does not
    follow your thumb reads as a button that happens to be a swipe.
  */
  gestureEnabled: true,
} satisfies ScreenOptions;

/** One built stylesheet per scheme, for the reason `makeStyles` caches. */
const cache = new Map<ColorScheme, ScreenOptions>();

/**
 * A hook, because the background below is a colour and colours move.
 *
 * **This used to be a plain exported object, and its background was frozen
 * dark.** `contentStyle` was written as `{ backgroundColor: colors.bg }` at
 * module scope, and `colors` is a binding `applyColorScheme` reassigns — so
 * the value taken was whichever ramp happened to be in force when the module
 * was first imported, which is always the dark one. Every pushed page in all
 * five tabs then carried a near-black content background in light mode.
 *
 * The comment that used to sit here called it a harmless fallback behind the
 * navigation theme. That was half right: the navigation theme does paint the
 * gap between two screens, and it does follow the scheme. But `contentStyle`
 * paints the screen's own content container, which is not the gap — it is
 * what sits behind the page itself for as long as the page is open.
 *
 * Cached per scheme rather than rebuilt per render: React Navigation compares
 * `screenOptions` by identity, and a fresh object every render would re-apply
 * them on every frame.
 */
export function useStackScreenOptions(): ScreenOptions {
  const { scheme } = useTheme();

  const cached = cache.get(scheme);
  if (cached) return cached;

  const built: ScreenOptions = {
    ...BASE_SCREEN_OPTIONS,
    contentStyle: {
      backgroundColor: (scheme === 'light' ? lightColors : darkColors).bg,
    },
  };
  cache.set(scheme, built);
  return built;
}
