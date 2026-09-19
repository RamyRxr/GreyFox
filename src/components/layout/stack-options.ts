import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';

import { colors } from '@/theme';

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
 * The background is set here as well as on each screen: without it the
 * window behind a sliding page is the theme's default white for exactly as
 * long as the animation lasts, which is the flash you see at the edge.
 */
export const stackScreenOptions: ScreenOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: colors.bg },
  animation: 'slide_from_right',
  animationDuration: 260,
  /*
    Lets an Android back-swipe drag the page rather than snapping it. The
    gesture is how people leave a pushed screen, and one that does not
    follow your thumb reads as a button that happens to be a swipe.
  */
  gestureEnabled: true,
};
