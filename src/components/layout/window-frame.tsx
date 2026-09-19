import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { XIcon } from 'phosphor-react-native';

import { WINDOW_MOTION } from './card-motion';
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
   * `fit` is the default and the one to reach for: the window is as tall as
   * what is in it, capped at the screen, so a list of two is two rows tall and
   * the same list of twenty fills the screen. Nothing has to decide in advance.
   *
   * `tall` keeps a floor under that — a browser whose list is empty still
   * reads as a place you are searching in rather than as a message. `full`
   * takes everything, for a window you work in rather than glance at.
   */
  size?: 'fit' | 'tall' | 'full';
  /**
   * Controls in the head, before the close button.
   *
   * For things done *to* what the window is about — save it as a recipe,
   * delete it — as opposed to the footer, which is how you leave. They were
   * buttons at the bottom of the body, where they sat between the last section
   * and the footer and read as two more form controls.
   */
  actions?: ReactNode;
  /**
   * Pinned above the body — a search bar, a totals strip.
   *
   * Above the scroll rather than in it: a search field that scrolls away is
   * gone exactly when a long list makes it useful.
   */
  header?: ReactNode;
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
  visible, title, subtitle, onClose, size = 'fit', actions, header, footer, children,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/*
        A Modal is its own native window and does not inherit the activity's
        keyboard resizing, so iOS needs telling. Android resizes the window
        itself and needs no help — 'height' there *shrinks* the child instead,
        which collapses the window the moment a field takes focus.
      */}
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/*
          Animated, so the window *grows* when a section unfolds inside it
          rather than being replaced by a taller one between two frames. The
          contents are laid out at their final size straight away and clipped
          by `overflow: hidden` until the frame catches up.
        */}
        <Animated.View
          style={[
            styles.window,
            size === 'tall' && styles.windowTall,
            size === 'full' && styles.windowFull,
          ]}
          layout={WINDOW_MOTION.layout}
        >
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text>
              ) : null}
            </View>
            {actions}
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

          {header ? <View style={styles.header}>{header}</View> : null}

          <ScrollView
            style={[styles.body, size !== 'fit' && styles.bodyFilled]}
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
        </Animated.View>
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
      One padding, and therefore one width.

      On a phone the window is narrower than its 460 cap, so this padding *is*
      the width. Varying it per window is how three windows on one screen ended
      up three different widths.
    */
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  window: {
    // Never taller than the screen it floats on; shorter whenever it can be.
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
  /* A floor, not a height: it still grows past this to the cap above. */
  windowTall: { minHeight: '80%' },
  windowFull: { flex: 1 },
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
  /*
    Hugs its contents, and shrinks to fit when there are more of them than the
    window's cap allows.

    This is what makes a window with two meals in it two meals tall. The `max`
    size that used to exist filled the screen whatever it held, which left an
    empty day's window mostly empty — a lot of nothing, framed.
  */
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  body: { flexGrow: 0 },
  /*
    Takes the room the window was given, rather than only what it needs.

    Without this a `full` window would be full height with its contents
    bunched at the top and the footer floating in the middle of it.
  */
  bodyFilled: { flex: 1, flexGrow: 1 },
  bodyContent: { padding: spacing.lg, gap: spacing.md },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
});
