import {
  BarbellIcon,
  CalendarCheckIcon,
  ChartLineUpIcon,
  GearSixIcon,
  SneakerMoveIcon,
  type Icon,
} from 'phosphor-react-native';

import { TopTabs } from 'expo-router/js-top-tabs';
import type { ColorValue } from 'react-native';

import { LiquidTabBar, TAB_ICON_SIZE, type TabBarProps } from '@/components';
import { useStrings } from '@/i18n';

/**
 * The five tabs, in the order the design puts them.
 *
 * Each tab is a route *group* rather than a single screen, so a tab can push
 * its own stack — browsing into an exercise keeps the tab bar visible, which
 * is what the prototype shows on every screen.
 *
 * The navigator is `TopTabs` pinned to the bottom rather than the usual
 * `Tabs`, and the swap is not cosmetic. Bottom tabs mount one screen at a time
 * and cross-fade, so there is no such thing as being half way between two —
 * a swipe could only ever fire a navigation once it ended. Top tabs lay the
 * screens out side by side in a pager, which is what makes a drag show two
 * pages at once and lets you stop in the middle.
 *
 * It comes from `expo-router/js-top-tabs`, not from
 * `@react-navigation/material-top-tabs`. Since SDK 56 expo-router refuses to
 * run alongside the standalone react-navigation packages outright — importing
 * one fails the bundle with a hard error — so it vendors its own copy, and
 * that is the one to reach for.
 */
export default function TabsLayout() {
  const t = useStrings();
  return (
    <TopTabs
      // Drawn by hand rather than configured: the cut in the bar's top edge is
      // part of the bar's own outline and moves with the disc, which no amount
      // of `tabBarStyle` can express.
      tabBar={(props: TabBarProps) => <LiquidTabBar {...props} />}
      tabBarPosition="bottom"
      screenOptions={{
        swipeEnabled: true,
        // Every tab stays mounted. The alternative shows a blank panel for the
        // first frames of a swipe onto a tab you have not opened yet, which
        // defeats the point of being able to see where you are going. The app
        // is local-first with no network state to keep warm, so five live
        // screens cost little.
        lazy: false,
      }}
    >
      <TopTabs.Screen
        name="today"
        options={{ title: t.tabs.today, tabBarIcon: tabIcon(CalendarCheckIcon) }}
      />
      <TopTabs.Screen
        name="gym"
        options={{ title: t.tabs.gym, tabBarIcon: tabIcon(BarbellIcon) }}
      />
      <TopTabs.Screen
        name="home"
        options={{ title: t.tabs.graphs, tabBarIcon: tabIcon(ChartLineUpIcon) }}
      />
      <TopTabs.Screen
        name="cardio"
        options={{ title: t.tabs.cardio, tabBarIcon: tabIcon(SneakerMoveIcon) }}
      />
      <TopTabs.Screen
        name="settings"
        options={{ title: t.tabs.settings, tabBarIcon: tabIcon(GearSixIcon) }}
      />
    </TopTabs>
  );
}

/**
 * Builds a tab icon renderer.
 *
 * **It must use the `color` it is given.** An earlier version ignored it and
 * picked its own from `focused`, which meant the active icon drew in
 * `colors.accent` — on top of a disc that is very nearly the same purple. The
 * icon was not being covered by the disc, it was being painted *in* it.
 *
 * The size is fixed here rather than taken from the caller because the tab bar
 * sizes the box around the icon from the same constant; the two have to agree,
 * so there is one number and both read it.
 */
function tabIcon(IconComponent: Icon) {
  return function TabBarIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return (
      <IconComponent
        size={TAB_ICON_SIZE}
        /*
          The navigator types `color` as any colour React Native accepts, and
          Phosphor takes a string. `LiquidTabBar` only ever hands over palette
          strings, so the other kind cannot arrive; if one ever did, the icon
          would fall back to its own colour rather than draw an invalid one.
        */
        color={typeof color === 'string' ? color : undefined}
        weight={focused ? 'fill' : 'regular'}
      />
    );
  };
}
