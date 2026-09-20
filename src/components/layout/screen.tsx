import { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { chartFocus } from '../charts/chart-focus';
import { makeStyles } from '@/theme';

interface Props {
  children: ReactNode;
  /** Set false for screens that manage their own scrolling, like a live map. */
  scroll?: boolean;
}

/**
 * Every screen's outer shell: safe-area insets, the page background, the
 * standard horizontal padding, and keyboard handling.
 *
 * **No Pressable wrapper.** An earlier version wrapped the ScrollView in a
 * `Pressable` so tapping anywhere dismissed the keyboard. That put a press
 * responder in front of every scroll gesture, and the whole app scrolled
 * badly for it. `keyboardDismissMode="on-drag"` does the same job for free —
 * the keyboard closes the moment you start scrolling — and costs nothing,
 * because it is handled natively rather than through the JS responder chain.
 *
 * `edges` excludes 'bottom' because the dock sits there. The body reserves
 * `layout.tabBarClearance` instead, since the dock floats over the content
 * rather than displacing it.
 *
 * **`onTouchStart` is this page's click-outside.** A chart tooltip stays put
 * once opened, which is what makes a value readable, and used to mean it never
 * closed — the panel from a tap three scrolls ago sat over the page until
 * another bucket was touched. This is the other half: any touch on the page
 * asks for the open reading to close, and a touch that lands on a chart has
 * that chart claim it back in the same gesture. `onTouchStart` rather than a
 * responder, deliberately — it observes touches as they bubble without
 * competing for them, so it cannot take a gesture away from the scroll.
 */
export function Screen({ children, scroll = true }: Props) {
  const styles = useStyles();

  const dismissReadings = () => chartFocus.requestClear();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onTouchStart={dismissReadings}
            // A fling carries the page away from whatever was open, so the
            // reading should not still be there when it lands.
            onScrollBeginDrag={dismissReadings}
            // Long screens (Home carries three charts) render far more than
            // fits; detaching offscreen subviews keeps the scroll cheap.
            removeClippedSubviews
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.body]} onTouchStart={dismissReadings}>
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  body: {
    paddingHorizontal: t.layout.screenPadding,
    paddingBottom: t.layout.tabBarClearance,
    gap: t.layout.cardGap,
  },
}));
