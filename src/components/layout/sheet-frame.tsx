import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CaretLeftIcon } from 'phosphor-react-native';

import { useKeyboardHeight, useStableFrame } from './keyboard-lift';
import { useStrings } from '@/i18n';
import { colors, makeStyles, spacing, typography } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  /**
   * A control at the top right, opposite the back button.
   *
   * It replaces the invisible spacer that balances the back button, so the
   * title stays centred whether or not one is given.
   */
  action?: ReactNode;
  /** Pinned above the scrolling body — a search bar, a totals strip. */
  header?: ReactNode;
  /** Pinned below it — Save and Cancel, which must not scroll away. */
  footer?: ReactNode;
  /**
   * Renders the same chrome *without* the Modal, filling whatever it is put
   * in. `visible` is ignored in this mode.
   *
   * It exists so a surface can be a window inside Settings and a whole screen
   * from the Gym tab without being written twice. Nesting the Modal inside a
   * route would also play two slide animations against each other — the route
   * pushing and the modal presenting — which is the stutter and white flash
   * that comes of animating the same arrival twice.
   */
  inline?: boolean;
  /**
   * Floats over the sheet — the Undo after a delete. The sheet is its own
   * native window, so an Undo bar left on the page would sit underneath it.
   */
  overlay?: ReactNode;
  /**
   * False when the body brings its own scrolling — a `FlatList` of every food
   * in the library. Inside this sheet's ScrollView a list is given unlimited
   * height and renders every row at once, which is the one thing a
   * virtualised list exists not to do. The same switch `WindowFrame` has.
   *
   * The body then supplies its own padding, including the room for the
   * gesture bar and the keyboard this sheet's scroll view would have added.
   */
  scroll?: boolean;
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
  visible, title, subtitle, onClose, action, header, footer, inline, overlay, scroll = true,
  children,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  /*
    The status bar's height, asked for rather than guessed at.

    This opened with a flat 24pt of top padding, which is under the status bar
    on most Android phones and under the cut-out on the rest — so the back
    button, the one way out of a full-screen sheet, sat jammed against the
    clock. `inline` made it worse: rendered into a route there is no
    `SafeAreaView` above it at all, so that 24 was the entire allowance.
  */
  const insets = useSafeAreaInsets();

  /*
    The keyboard covers this sheet; it does not shrink it.

    Same problem `WindowFrame` has and the same cause: React Native builds
    every Modal as its own Android dialog and forces ADJUST_RESIZE on it,
    whatever the activity's `adjustPan` says. A full-screen sheet is `flex: 1`
    inside that dialog, so it collapsed to whatever was left above the
    keyboard and the footer came up to meet the field you had just tapped.

    Pinned to the height it had before the keyboard instead. What ends up
    behind the keyboard is the bottom of a scroll view, which is where the
    padding below sends the focused field anyway. See `keyboard-lift`.
  */
  const { frame, onLayout } = useStableFrame();
  const keyboard = useKeyboardHeight();
  /*
    A Modal is its own native window, so it does not inherit the activity's
    keyboard resizing. Without this the keyboard covers whatever is being typed
    into and the scroll view lurches trying to reveal it.
  */
  const body = (
      <View
        style={[
          styles.sheet,
          { paddingTop: insets.top + spacing.md },
          frame.height > 0 ? { height: frame.height } : styles.sheetFill,
        ]}
        onLayout={onLayout}
      >
        <View style={styles.head}>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel={t.ui.back}
          >
            <CaretLeftIcon size={17} color={colors.text} />
          </Pressable>

          <View style={styles.headText}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
            ) : null}
          </View>

          {/*
            The action, or an empty box the same size. Either way the title
            sits truly centred rather than shifting when a sheet happens to
            have a control here. The action is rendered directly rather than
            wrapped, so its own 40pt target is the thing being tapped.
          */}
          {action ?? <View style={styles.back} />}
        </View>

        {/*
          Padded here rather than by whatever is passed in.

          The head above ends in a hairline rule, and a search field handed
          straight in sat against it — the box's own border and the header's
          rule became one 2px line, which read as the field being part of the
          title bar rather than the top of the list. Every header wants this
          gap, so the frame owns it.
        */}
        {header ? <View style={styles.header}>{header}</View> : null}

        {scroll ? (
        <ScrollView
          style={styles.body}
          /*
            The gesture bar is part of the bottom, so the last row of a long
            list has to clear it as well as the screen edge. Asked for rather
            than guessed at, the same as the top.
          */
          contentContainerStyle={[
            styles.bodyContent,
            /*
              Room to scroll a focused field out from under the keyboard.
              Without it the bottom of the form is unreachable while typing,
              because the sheet no longer shrinks to make space.
            */
            { paddingBottom: spacing.xxl + insets.bottom + keyboard },
          ]}
          keyboardShouldPersistTaps="handled"
          /*
            Not `on-drag`.

            The scroll this view does on its own to bring a focused field above
            the keyboard registers as a drag, which dismissed the keyboard,
            which refocused, which scrolled again — the flicker you get while
            typing into a field on a sheet. A form should not close its own
            keyboard; there is a Done key for that.
          */
          keyboardDismissMode="none"
        >
          {children}
        </ScrollView>
        ) : (
          <View style={styles.body}>{children}</View>
        )}

        {footer ? <View style={styles.footer}>{footer}</View> : null}
        {overlay}
      </View>
  );

  if (inline) return body;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      /*
        `transparent`, and the sheet paints its own background.

        An opaque Modal gets a *white* window background on Android, and the
        window is on screen from the first frame of the slide while the child
        is still laying out — which is the white flash you see for a moment
        every time one of these opens. A transparent window has nothing to
        flash: the screen underneath shows through until the sheet covers it,
        which is what a sheet sliding up should look like anyway.
      */
      transparent
      hardwareAccelerated
      onRequestClose={onClose}
    >
      {body}
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  sheet: { backgroundColor: t.colors.bg },
  /* Until the first t.layout has been measured. See the note in the body. */
  sheetFill: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    paddingBottom: t.spacing.md,
    // A rule under the title, so the body scrolls *under* a header rather
    // than starting in an ambiguous gap below one.
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.divider,
  },
  /*
    40pt, so the one way out of a full-screen sheet is not a 32pt target, and
    ringed rather than only filled — a `surface` chip on a `bg` page is very
    nearly invisible against this palette.
  */
  back: {
    width: 40, height: 40, borderRadius: t.radius.md,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /* Padded to match `bodyContent`, so a search bar lines up with the list. */
  header: { paddingTop: t.spacing.lg, paddingHorizontal: t.spacing.xl },
  headText: { flex: 1, alignItems: 'center', gap: 1 },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: t.colors.text },
  subtitle: { ...typography.caption, color: t.colors.textMuted },
  body: { flex: 1 },
  bodyContent: {
    paddingHorizontal: t.spacing.xl,
    paddingTop: t.spacing.lg,
    // Panels are their own surfaces now, so they need air between them; at
    // 7pt they read as one block with seams in it.
    gap: t.spacing.md,
  },
  footer: {
    flexDirection: 'row',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.xl,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
    backgroundColor: t.colors.bg,
  },
}));
