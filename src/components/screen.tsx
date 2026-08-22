import { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme';

interface Props {
  children: ReactNode;
  /** Set false for screens that manage their own scrolling, like a live map. */
  scroll?: boolean;
}

/**
 * Every screen's outer shell: safe-area insets, the page background, and the
 * standard horizontal padding.
 *
 * `edges` excludes 'bottom' because the tab bar already sits there — insetting
 * again would leave a visible gap above it.
 */
export function Screen({ children, scroll = true }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.body]}>{children}</View>
      )}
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
