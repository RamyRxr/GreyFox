import { Tabs } from 'expo-router';
import {
  BarbellIcon,
  CalendarCheckIcon,
  ChartLineUpIcon,
  GearSixIcon,
  SneakerMoveIcon,
  type Icon,
} from 'phosphor-react-native';

import { colors, layout, typography } from '@/theme';

/**
 * The five tabs, in the order the design puts them.
 *
 * Each tab is a route *group* rather than a single screen, so a tab can push
 * its own stack — browsing into an exercise keeps the tab bar visible, which
 * is what the prototype shows on every screen.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          borderTopWidth: 1,
          height: 62,
          paddingTop: 6,
        },
        tabBarLabelStyle: typography.tabLabel,
      }}
    >
      <Tabs.Screen
        name="today"
        options={{ title: 'Today', tabBarIcon: tabIcon(CalendarCheckIcon) }}
      />
      <Tabs.Screen
        name="gym"
        options={{ title: 'Gym', tabBarIcon: tabIcon(BarbellIcon) }}
      />
      <Tabs.Screen
        name="home"
        options={{ title: 'Home', tabBarIcon: tabIcon(ChartLineUpIcon) }}
      />
      <Tabs.Screen
        name="cardio"
        options={{ title: 'Cardio', tabBarIcon: tabIcon(SneakerMoveIcon) }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: tabIcon(GearSixIcon) }}
      />
    </Tabs>
  );
}

/**
 * Builds a tab icon renderer.
 *
 * The colour comes from the theme rather than from the `color` the navigator
 * passes in, because that value is a `ColorValue` — which may be an opaque
 * platform colour, not a string Phosphor can use. Driving it from `focused`
 * also lets the active tab switch to the filled icon weight, which is what
 * the design does.
 */
function tabIcon(IconComponent: Icon) {
  return function TabBarIcon({ focused }: { focused: boolean }) {
    return (
      <IconComponent
        size={layout.tabIconSize}
        color={focused ? colors.accent : colors.textFaint}
        weight={focused ? 'fill' : 'regular'}
      />
    );
  };
}
