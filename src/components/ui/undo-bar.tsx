import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { ArrowUUpLeftIcon } from 'phosphor-react-native';

import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

/** How long the undo stays offered. Long enough to notice, short enough to go. */
const LINGER_MS = 5000;

interface Props {
  /** What was just done — "Chicken breast deleted". Null hides the bar. */
  message: string | null;
  onUndo: () => void;
  /** Called when the window closes, whether by timeout or by undoing. */
  onDismiss: () => void;
}

/**
 * "Deleted. Undo?" — instead of "Are you sure?".
 *
 * A confirm dialog taxes every deliberate delete to catch the rare accidental
 * one, and it asks the question at the worst moment: before you have seen what
 * happens. This does the delete immediately and keeps the way back open for
 * five seconds, which costs nothing until it is needed.
 *
 * It floats above the tab bar rather than sitting in the page, so it does not
 * push the list it is talking about, and it is rendered outside `Screen` so it
 * cannot scroll away from the thing that just vanished.
 */
export function UndoBar({ message, onUndo, onDismiss }: Props) {
  const styles = useStyles();
  const t = useStrings();

  useEffect(() => {
    if (message === null) return;
    const timer = setTimeout(onDismiss, LINGER_MS);
    return () => clearTimeout(timer);
    // Re-armed per message: deleting a second thing restarts the window rather
    // than inheriting what was left of the first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  if (message === null) return null;

  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(120)}
      style={styles.wrap}
      pointerEvents="box-none"
    >
      <View style={styles.bar}>
        <Text style={styles.message} numberOfLines={1}>{message}</Text>
        <Pressable
          onPress={onUndo}
          hitSlop={10}
          style={styles.undo}
          accessibilityRole="button"
          accessibilityLabel={t.ui.undo.label(message)}
        >
          <ArrowUUpLeftIcon size={14} color={colors.accent} />
          <Text style={styles.undoLabel}>{t.common.undo}</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

/** What `useUndo` hands back. */
export interface Undo {
  /** Offers "message · Undo" for five seconds; tapping Undo runs `restore`. */
  offer: (message: string, restore: () => void) => void;
  /** The bar itself, to draw on the page and on every window a delete can happen in. */
  bar: ReactNode;
}

/**
 * One delete's way back: the state behind an `UndoBar`, and the bar.
 *
 * **Draw `bar` on the page and pass it as `overlay` to every window a delete
 * can happen in.** Each window is its own native layer, so a bar left only on
 * the page sat underneath whichever one was open — dimmed, and out of reach.
 * Handed to those windows as well, it is drawn on top of the one you are in.
 *
 * A second delete replaces the first offer: only the latest can be undone, the
 * same as everywhere else in the app.
 */
export function useUndo(): Undo {
  const [pending, setPending] = useState<{ message: string; restore: () => void } | null>(null);

  return {
    offer: (message, restore) => setPending({ message, restore }),
    bar: (
      <UndoBar
        message={pending?.message ?? null}
        onUndo={() => { pending?.restore(); setPending(null); }}
        onDismiss={() => setPending(null)}
      />
    ),
  };
}

const useStyles = makeStyles((t) => ({
  /*
    Centred and only as wide as it needs to be.

    It used to stretch the full width of the screen, which made a five-second
    aside look like a permanent bar the t.layout had gained. A pill sized to its
    own text reads as something passing through.
  */
  wrap: {
    position: 'absolute',
    left: t.spacing.xl,
    right: t.spacing.xl,
    alignItems: 'center',
    // Clear of the floating dock, which the whole app already reserves for.
    bottom: t.layout.tabBarClearance,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    // `flexShrink` rather than a width: a long food name gets truncated
    // instead of pushing the Undo off the end of the screen.
    maxWidth: '100%',
    gap: t.spacing.sm,
    paddingVertical: 5,
    paddingLeft: t.spacing.lg,
    paddingRight: 5,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderTopColor: t.colors.edgeHighlight,
  },
  message: { flexShrink: 1, ...typography.label, color: t.colors.textSecondary },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    // 36pt of hit area inside a 46pt pill: this is a five-second window, so it
    // has to be easy to hit without the pill becoming a slab.
    paddingVertical: 9,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
  },
  undoLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
}));
