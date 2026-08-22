import { ReactNode } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme';

interface Props {
  children: ReactNode;
  /** Set false for screens that manage their own scrolling, like a live map. */
  scroll?: boolean;
}

/**
 * Every screen's outer shell: safe-area insets, the page background, the
 * standard horizontal padding, and keyboard handling.
 *
 * The keyboard parts are native-only concerns with no web equivalent:
 *
 *   - `KeyboardAvoidingView` lifts the content so a focused field near the
 *     bottom is not hidden. iOS and Android need different behaviours; on
 *     Android the OS already resizes the window, so 'height' is correct there
 *     and 'padding' on iOS.
 *   - Tapping outside a field dismisses the keyboard. Nothing does this by
 *     default, and without it a numeric keypad can cover half the screen with
 *     no obvious way to close it.
 *
 * `edges` excludes 'bottom' because the tab bar already sits there.
 */
export function Screen({ children, scroll = true }: Props) {
  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.body}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, styles.body]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={styles.flex} onPress={Keyboard.dismiss} accessible={false}>
          {body}
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxl,
    gap: layout.cardGap,
  },
});
