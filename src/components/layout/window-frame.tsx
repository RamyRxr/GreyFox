import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { XIcon } from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  /** One line under the title, in the voice of a caption. */
  subtitle?: string;
  onClose: () => void;
  /**
   * How much of the screen the window takes.
   *
   * `medium` is a form: as tall as what is in it, floating in the middle.
   * `max` is a place you stay in for a while — it fills the screen but for a
   * margin, so what is behind it is still visible as context rather than as
   * something you might tap.
   *
   * **Width does not vary with it.** Both sizes are the same width, because a
   * window that changes shape depending on what is in it reads as a different
   * window every time. See `backdrop`.
   */
  size?: 'medium' | 'max';
  /** Pinned below the body — Save and Cancel, which must not scroll away. */
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * The window every "do something" surface in the app opens as.
 *
 * `SheetFrame` is the other half of this pair and answers a different
 * question: it is a full-screen push with a back caret, for places you *go*.
 * This is a window laid over where you already are, with an X — for things you
 * *do* and then close.
 *
 * Writing that chrome once is the point. Three windows on the nutrition screen
 * alone had each picked their own width, padding and close button, so the same
 * act — open a thing, fill it in, close it — looked like three different
 * mechanisms. One component means one measurement to change.
 *
 * Tapping the backdrop deliberately does **not** dismiss: there is typing in
 * these, and a mistimed tap should not throw it away. The X does that.
 */
export function WindowFrame({
  visible, title, subtitle, onClose, size = 'medium', footer, children,
}: Props) {
  const max = size === 'max';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/*
        A Modal is its own native window and does not inherit the activity's
        keyboard resizing, so iOS needs telling. Android resizes the window
        itself and needs no help — 'height' there *shrinks* the child instead,
        which collapses the window the moment a field takes focus.
      */}
      <KeyboardAvoidingView
        style={[styles.backdrop, max && styles.backdropMax]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.window, max && styles.windowMax]}>
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <XIcon size={16} color={colors.neutral300} />
            </Pressable>
          </View>

          <ScrollView
            style={[styles.body, max && styles.bodyMax]}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            /*
              Not `on-drag`. The scroll this view does on its own to lift a
              focused field above the keyboard registers as a drag, which
              dismisses the keyboard, which refocuses, which scrolls again —
              the flicker you get while typing on a sheet.
            */
            keyboardDismissMode="none"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    /*
      The horizontal padding is the same at both sizes, on purpose.

      On a phone the window is narrower than its 460 cap, so this padding *is*
      the width — and varying it by size would give every window a different
      one. Only the vertical margin changes: a form floats, a place fills.
    */
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  backdropMax: { paddingVertical: spacing.lg },
  window: {
    maxHeight: '100%',
    // Capped so a form does not stretch across a tablet.
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    borderRadius: radius.xl,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    overflow: 'hidden',
  },
  /* Fills the padded area rather than hugging its contents. */
  windowMax: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  headText: { flex: 1, gap: 2 },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  subtitle: { ...typography.caption, fontSize: 12.5, color: colors.textMuted, lineHeight: 17 },
  close: {
    width: 36, height: 36, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  /* Hugs its contents at medium; fills the window at max. */
  body: { flexGrow: 0 },
  bodyMax: { flex: 1, flexGrow: 1 },
  bodyContent: { padding: spacing.lg, gap: spacing.md },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
});
