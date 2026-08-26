import { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout } from '@/theme';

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
 */
export function Screen({ children, scroll = true }: Props) {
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
            // Long screens (Home carries three charts) render far more than
            // fits; detaching offscreen subviews keeps the scroll cheap.
            removeClippedSubviews
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.body]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.tabBarClearance,
    gap: layout.cardGap,
  },
});
