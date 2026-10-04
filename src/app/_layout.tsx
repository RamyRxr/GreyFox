import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack, ThemeProvider as NavigationThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import migrations from '../../drizzle/migrations';
import { db, useFirstRunSeed } from '@/db';
import { adoptLegacyFoodImages } from '@/db/repositories/food-images';
import { readSettings } from '@/db/repositories/settings';
import { syncReminder } from '@/features/settings/reminder';
import { flushRecording, reconcileLocation, recoverRecording } from '@/features/cardio/recorder';
/*
  For its side effect: defines the background location task before anything
  renders. See the file for why that has to be module scope.
*/
import '@/features/cardio/location-task';
import { useRestTimer } from '@/stores/rest-timer';
import { hydrateWorkoutDraft, useWorkoutStore } from '@/stores/workout';
import { navigationTheme, useStackScreenOptions } from '@/components/layout/stack-options';
import { FoodsProvider } from '@/features/nutrition';
import { useSettings } from '@/features/settings';
import { colors, makeStyles, ThemeProvider, typography, useTheme } from '@/theme';

/**
 * Root layout, and the gate in front of the database.
 *
 * Pending migrations apply here and **nothing renders until they finish**.
 * That ordering is not a nicety: a screen mounted first would query a table
 * that does not exist yet, on the very first launch of every install.
 *
 * On a fresh install this runs migration 0000, which creates all 25 tables. On
 * an upgrade it runs whichever migrations that phone has not seen — Drizzle
 * keeps a private table of the ones already applied, so the work is decided by
 * the file on the device rather than by the version of the app.
 *
 * **Then the first-run seed and a parked workout**, both for the same reason:
 * migrations build empty tables, and empty tables are not a usable app. The
 * gate stays shut until both have finished, because a screen that mounted in
 * between would read empty tables as "nothing logged yet" — a state that looks
 * exactly like a working app you have not used, and reports nothing wrong.
 *
 * **A failure is shown, never swallowed.** If a migration cannot apply, the
 * database is in a state the app does not understand, and carrying on would
 * mean writing into it anyway. The screen that says so is deliberately plain
 * and uses no component from `@/components`, because those read from a
 * database this branch has just established is not usable.
 */
export default function RootLayout() {
  useRestTimerTick();
  const { success, error } = useMigrations(db, migrations);
  const seed = useFirstRunSeed(success);

  /*
    A workout left running when the app was killed, put back.

    In an effect, and the gate below waits for it. It used to run inside a
    `useMemo` to avoid the Gym tab painting once with an empty session —
    right about the flash, wrong about how to prevent it. Writing to an
    external store while React is rendering is what React 19 throws on, and
    it threw on every launch that had a parked session.
  */
  const hydrated = useWorkoutStore((state) => state.hydrated);
  useEffect(() => {
    if (seed.done) hydrateWorkoutDraft();
  }, [seed.done]);
  useCardioRecovery(seed.done);
  useFoodImageAdoption(seed.done);
  useReminderSync(seed.done);

  if (error) return <Gate title="The database could not be opened" detail={error.message} />;
  if (seed.error) {
    return <Gate title="Your starting data could not be written" detail={seed.error.message} />;
  }
  if (!success || !seed.done || !hydrated) return <Gate title="Preparing your data…" busy />;

  return (
    // Required for anything from `react-native-gesture-handler` to receive
    // touches — the swipe-between-tabs gesture is dead without it, silently.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/*
          Below the migration gate, deliberately. It reads `settings.theme`,
          and the settings row does not exist until the migrations and the
          first-run seed have both finished — which is exactly what the
          returns above are waiting for.
        */}
        {/* The food library, read once for every screen — see `FoodsProvider`. */}
        <FoodsProvider>
          <Themed />
        </FoodsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * The app, under both themes — the app's own and React Navigation's.
 *
 * Two providers because they colour different things. Ours drives every
 * `StyleSheet` through `makeStyles` and the live `colors` object; React
 * Navigation's colours the card and container *between* two screens, which
 * is what showed as a white flash during a push before it was set.
 *
 * Split into its own component so `useSettings` is called below the gate
 * rather than beside it — the hook needs a database that has finished
 * migrating.
 */
function Themed() {
  const settings = useSettings();

  return (
    <ThemeProvider preference={settings.theme}>
      <Shell />
    </ThemeProvider>
  );
}

/**
 * Inside the provider, so it can read the *resolved* scheme.
 *
 * `settings.theme` can say `system`, which is not an answer — the phone's
 * own setting decides, and only `useTheme` knows what that resolved to. The
 * navigation colours and the status bar both need the answer rather than
 * the preference.
 */
function Shell() {
  const { scheme } = useTheme();
  const screenOptions = useStackScreenOptions();

  return (
    <NavigationThemeProvider value={navigationTheme(scheme)}>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </NavigationThemeProvider>
  );
}

/**
 * Anything thrown below this point, shown instead of swallowed.
 *
 * Expo Router renders this in place of the tree when a descendant throws. It
 * exists mainly for the read hooks in `features/*`: a failed `useLiveQuery`
 * rethrows rather than handing back an empty list, because an empty list is
 * indistinguishable from a day with nothing logged, and a tracker that quietly
 * reports "nothing" over data that is actually there is worse than one that
 * stops and says so.
 *
 * `retry` remounts the subtree, which is the right offer here — the usual
 * cause is transient (the database busy mid-write), and the alternative is
 * making the user force-quit an app whose data is fine.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <Gate title="Something went wrong reading your data" detail={error.message} onRetry={retry} />
  );
}

/**
 * The pre-database screen: a spinner, or the reason there is no app.
 *
 * Deliberately built from nothing but React Native primitives and colour
 * tokens. Anything richer would be a component that expects data, on the one
 * screen that exists because the data layer is not ready.
 */
function Gate({
  title, detail, busy, onRetry,
}: {
  title: string; detail?: string; busy?: boolean; onRetry?: () => void;
}) {
  const styles = useStyles();

  return (
    <View style={styles.gate}>
      {busy ? <ActivityIndicator color={colors.accent} /> : null}
      <Text style={styles.gateTitle}>{title}</Text>
      {detail ? <Text style={styles.gateDetail}>{detail}</Text> : null}
      {onRetry ? (
        <Pressable style={styles.gateRetry} onPress={onRetry}>
          <Text style={styles.gateRetryText}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  gate: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.md,
    padding: t.spacing.xl,
    backgroundColor: t.colors.bg,
  },
  gateTitle: { ...typography.row, color: t.colors.text, textAlign: 'center' },
  gateDetail: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.warm,
    textAlign: 'center',
    lineHeight: 18,
  },
  gateRetry: {
    marginTop: t.spacing.sm,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accent,
  },
  gateRetryText: { ...typography.row, color: t.colors.bg },
}));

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

/**
 * Food photos saved before the app kept its own copy, copied in now — while
 * the picker's temporary files they point at may still be there.
 *
 * After the gate rather than in it, the same as cardio recovery: a photo that
 * cannot be copied is not a reason to keep anyone out of their data. Said,
 * though, not swallowed.
 */
function useFoodImageAdoption(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    try {
      adoptLegacyFoodImages();
    } catch (error) {
      Alert.alert(
        'Some food photos could not be moved into the app',
        error instanceof Error ? error.message : String(error),
      );
    }
  }, [ready]);
}

/**
 * The daily reminder rescheduled from the settings row, so the phone's copy of
 * it cannot drift — a restored backup, or cleared app data, would otherwise
 * leave the switch and the schedule saying different things. See
 * `syncReminder`. Quiet on failure: the next launch tries again, and nothing
 * here is worth an alert before the app has even opened.
 */
function useReminderSync(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    syncReminder(readSettings()).catch(() => undefined);
  }, [ready]);
}

/**
 * A cardio session the app was killed in the middle of, put back paused —
 * and, while one runs, the unflushed route written the moment the app leaves
 * the foreground, which is when Android is most likely to reclaim it.
 *
 * Recovery failing does **not** close the gate. The row stays in the
 * database, where a later launch can try again; locking the whole app out
 * over one unreadable run would be the larger loss. It is said, though, not
 * swallowed.
 */
function useCardioRecovery(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    try {
      recoverRecording();
    } catch (error) {
      Alert.alert(
        'An unfinished cardio session could not be restored',
        error instanceof Error ? error.message : String(error),
      );
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') flushRecording();
      if (state === 'active') reconcileLocation();
    });
    return () => subscription.remove();
  }, [ready]);
}
