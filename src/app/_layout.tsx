import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useRestTimer } from '@/stores/rest-timer';
import { colors } from '@/theme';

/**
 * Root layout.
 *
 * Once the database exists this is also the gate: pending Drizzle migrations
 * apply here, then the first-run seed, and nothing renders until both finish.
 * Rendering a screen before migrations run would query a table that does not
 * exist yet.
 */
export default function RootLayout() {
  useRestTimerTick();

  return (
    // Required for anything from `react-native-gesture-handler` to receive
    // touches — the swipe-between-tabs gesture is dead without it, silently.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Drives the rest timer from the root, so it keeps counting no matter which
 * screen is mounted — the whole point of a rest timer is that you can leave
 * the set-logger and come back to it.
 *
 * The interval only exists while a timer is actually running.
 */
function useRestTimerTick() {
  const running = useRestTimer((state) => state.remaining !== null && !state.paused);
  const tick = useRestTimer((state) => state.tick);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [running, tick]);
}
