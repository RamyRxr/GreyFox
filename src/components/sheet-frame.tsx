import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon } from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** Pinned above the scrolling body — a search bar, a totals strip. */
  header?: ReactNode;
  /** Pinned below it — Save and Cancel, which must not scroll away. */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * The shell every window on the Foods & Meals screen shares.
 *
 * Browsing a list, reading a food, reading a meal and filling in a form are
 * four different jobs, but they arrive the same way: something covers the
 * screen, and there is one way back out. Writing that chrome four times is how
 * four screens end up with three different back buttons.
 *
 * The way out is a caret, not a cross. These are pushed *onto* what you were
 * looking at rather than opened beside it — you go back to the list, you do
 * not dismiss it.
 */
export function SheetFrame({
  visible, title, subtitle, onClose, header, footer, children,
}: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.head}>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <CaretLeftIcon size={17} color={colors.text} />
          </Pressable>

          <View style={styles.headText}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
            ) : null}
          </View>

          {/* Balances the back button so the title sits truly centred. */}
          <View style={styles.back} />
        </View>

        {header}

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {children}
        </ScrollView>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg, paddingTop: spacing.xxl },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    // A rule under the title, so the body scrolls *under* a header rather
    // than starting in an ambiguous gap below one.
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  /* 40pt, so the one way out of a full-screen sheet is not a 32pt target. */
  back: {
    width: 40, height: 40, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headText: { flex: 1, alignItems: 'center', gap: 1 },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  body: { flex: 1 },
  bodyContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    // Panels are their own surfaces now, so they need air between them; at
    // 7pt they read as one block with seams in it.
    gap: spacing.md,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    backgroundColor: colors.bg,
  },
});
