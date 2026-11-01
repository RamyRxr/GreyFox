import { useState, type ReactNode } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { XIcon } from 'phosphor-react-native';

import { WINDOW_MOTION } from './card-motion';
import { useKeyboardHeight, useStableFrame, windowLift } from './keyboard-lift';
import { useStrings } from '@/i18n';
import { colors, makeStyles, motion, spacing, typography } from '@/theme';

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
   * `large` is nine tenths of that, sitting low with the page still showing
   * above it — for a window that is big because it has a lot in it, not
   * because it replaces the screen.
   */
  size?: 'fit' | 'tall' | 'large' | 'full';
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
  /**
   * False when the body brings its own scrolling — a `FlatList` of every
   * session ever recorded. Nested inside this window's ScrollView, a list
   * would be given unlimited height and render every row at once, which is
   * the one thing a virtualised list exists not to do.
   */
  scroll?: boolean;
  /**
   * Floats over the window rather than inside it — the Undo after a delete.
   *
   * A Modal is its own native window, so anything the page renders beside
   * this one is drawn *underneath* it: an Undo bar left on the page was dimmed
   * behind the backdrop and could not be tapped, exactly when the delete that
   * raised it had happened in here.
   */
  overlay?: ReactNode;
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
  visible, title, subtitle, onClose, size = 'fit', actions, header, footer, scroll = true, overlay,
  children,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  /*
    The keyboard moves this window; it does not resize it.

    React Native puts every Modal in its own Android dialog and forces that
    dialog to ADJUST_RESIZE, so the backdrop below is genuinely shorter while
    the keyboard is up — whatever the activity's own `adjustPan` says. Left
    alone, `maxHeight: '100%'` and `windowFull`'s `flex: 1` follow it down and
    the window collapses around the field you just touched.

    So the backdrop is pinned to the height it had *before* the keyboard and
    the window is translated up instead. What hangs below the fold is the part
    the keyboard is covering anyway. See `keyboard-lift`.
  */
  const { frame, onLayout } = useStableFrame();
  const keyboard = useKeyboardHeight();
  const [windowHeight, setWindowHeight] = useState(0);
  const lift = windowLift(frame.height, windowHeight, keyboard, spacing.md);

  /*
    `animationType="none"`, with the fade done here instead.

    Modal's own `fade` animates the native dialog while React has already
    re-rendered what is inside it — so closing a picker whose list had just
    changed (everything you selected is now excluded from it) left an empty
    window fading out: a black rounded rectangle where the content had been,
    which is what the "shadow of the closed window" was.

    Reanimated's `exiting` holds the children mounted until the animation
    finishes, so what fades out is the window you were looking at.
  */
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View
        style={styles.measure}
        onLayout={onLayout}
        entering={FadeIn.duration(motion.fast)}
        exiting={FadeOut.duration(motion.fast)}
      >
        <View
          /*
            `flex: 1` only until the first layout has been measured. After
            that the height is explicit, and it has to replace the flex rather
            than sit beside it — a flexed child stretches to its parent whatever
            height it is given, which is the shrink this is here to prevent.
          */
          style={[
            styles.backdrop,
            frame.height > 0 ? { height: frame.height } : styles.backdropFill,
          ]}
          pointerEvents="box-none"
        >
        {/*
          Animated, so the window *grows* when a section unfolds inside it
          rather than being replaced by a taller one between two frames. The
          contents are laid out at their final size straight away and clipped
          by `overflow: hidden` until the frame catches up.
        */}
        <Animated.View
          onLayout={(event) => setWindowHeight(event.nativeEvent.layout.height)}
          style={[
            styles.window,
            size === 'tall' && styles.windowTall,
            size === 'large' && styles.windowLarge,
            size === 'full' && styles.windowFull,
            lift > 0 && { transform: [{ translateY: -lift }] },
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
              accessibilityLabel={t.common.close}
            >
              <XIcon size={16} color={colors.text} weight="bold" />
            </Pressable>
          </View>

          {header ? <View style={styles.header}>{header}</View> : null}

          {scroll ? (
          <ScrollView
            style={[styles.body, size !== 'fit' && styles.bodyFilled]}
            /*
              A window too tall to rise clear of the keyboard lifts as far as
              it can and scrolls the rest. Without this padding there is
              nothing below the last field to scroll into, so the field the
              keyboard is covering stays covered.
            */
            contentContainerStyle={[
              styles.bodyContent,
              keyboard > 0 && lift < keyboard && { paddingBottom: keyboard - lift },
            ]}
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
          ) : (
            <View style={[styles.bodyStatic, size !== 'fit' && styles.bodyFilled]}>{children}</View>
          )}

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
        </View>
        {overlay}
      </Animated.View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  /* Shrinks with the keyboard, purely so `useStableFrame` can watch it do so. */
  measure: { flex: 1 },
  backdropFill: { flex: 1 },
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    /*
      One padding, and therefore one width.

      On a phone the window is narrower than its 460 cap, so this padding *is*
      the width. Varying it per window is how three windows on one screen ended
      up three different widths.
    */
    paddingHorizontal: t.spacing.xl,
    paddingVertical: t.spacing.xxl,
  },
  window: {
    // Never taller than the screen it floats on; shorter whenever it can be.
    maxHeight: '100%',
    // Capped so a form does not stretch across a tablet.
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    borderRadius: t.radius.xl,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    overflow: 'hidden',
  },
  /* A floor, not a height: it still grows past this to the cap above. */
  windowTall: { minHeight: '80%' },
  /* Nine tenths of the height, pushed to the bottom so the page shows at the top. */
  windowLarge: { height: '90%', marginTop: 'auto' },
  /* All the height bar five points at the top, so it reads as a window over
     the page rather than as the page itself. */
  windowFull: { flex: 1, marginTop: 5 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    paddingTop: t.spacing.xl,
    paddingBottom: t.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.divider,
  },
  headText: { flex: 1, gap: 2 },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: t.colors.text },
  subtitle: { ...typography.caption, fontSize: 12.5, color: t.colors.textMuted, lineHeight: 17 },
  close: {
    width: 36, height: 36, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  /*
    Hugs its contents, and shrinks to fit when there are more of them than the
    window's cap allows.

    This is what makes a window with two meals in it two meals tall. The `max`
    size that used to exist filled the screen whatever it held, which left an
    empty day's window mostly empty — a lot of nothing, framed.
  */
  header: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md },
  body: { flexGrow: 0 },
  /*
    Takes the room the window was given, rather than only what it needs.

    Without this a `full` window would be full height with its contents
    bunched at the top and the footer floating in the middle of it.
  */
  bodyFilled: { flex: 1, flexGrow: 1 },
  bodyContent: { padding: t.spacing.lg, gap: t.spacing.md },
  /* A body that scrolls itself: shrinks to the window's cap and lets the list inside do the rest. */
  bodyStatic: { flexShrink: 1 },
  footer: {
    flexDirection: 'row',
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
}));
