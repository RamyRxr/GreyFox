/*
  `react-hooks/immutability` is off for this file, and only this file.

  The rule flags every write to `translateX` inside the gesture handlers, on
  the grounds that the same value is named in a `useLayoutEffect` and is
  therefore something React owns. It is not: a Reanimated shared value lives on
  the UI thread and exists precisely to be written from outside the render
  cycle — that is the whole reason a gesture can track a finger at 120 Hz
  without a re-render. The React Compiler has no model for that, so it sees a
  mutation of an immutable binding where there is a hand-off between two
  threads.

  Scoped to this file rather than silenced globally, so the rule keeps working
  everywhere it is right.
*/
/* eslint-disable react-hooks/immutability */
import { type ReactNode, useLayoutEffect, useState } from 'react';
import { makeStyles } from '@/theme';
import { LayoutChangeEvent, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';

/** How far across a page you must drag before letting go commits the turn. */
const COMMIT_FRACTION = 0.28;
/** A flick this fast commits even if it never travelled far. */
const COMMIT_VELOCITY = 550;

interface Props {
  /**
   * Renders the page `offset` steps from the current one.
   *
   * Called for -1, 0 and 1 — the page before, the page you are on, and the one
   * after. Three slots rather than a list, because the day strip's pages are
   * infinite (there is always a previous week) and the chart deck's wrap
   * around. Both are "what is one step either way from here", which is a
   * question with the same answer shape whether there are five pages or
   * endless ones.
   */
  renderPage: (offset: -1 | 0 | 1) => ReactNode;
  onStep: (direction: -1 | 1) => void;
  /**
   * Anything that changes when the page does.
   *
   * The deck recentres itself the moment this changes, during the same render
   * that carries the new page. That ordering is the whole trick: recentre any
   * later and the new page appears already offset a full width sideways, then
   * visibly snaps into place.
   */
  page: string | number;
  /** Blocks the gesture past an edge — the day strip cannot run into the future. */
  canGoForward?: boolean;
  canGoBack?: boolean;
}

/**
 * Three pages side by side, dragged with a finger.
 *
 * Built rather than taken from a library because both callers need the same
 * unusual thing: the page is **not** picked from a fixed list. The day strip's
 * weeks go back forever and the chart deck's pages wrap, so neither can hand
 * over an array — but both can answer "render the one before this, and the one
 * after".
 *
 * **The pages move with the finger, not after it.** Letting go part-way is a
 * real state: you see half of this page and half of the next, and the deck
 * decides on release whether that was a turn or a change of mind. A control
 * that only animates *after* you commit cannot show you what you are about to
 * get, which is the whole reason to drag rather than tap an arrow.
 *
 * `activeOffsetX` is what keeps this from eating the page's vertical scroll:
 * the gesture stays dormant until the finger has moved further sideways than
 * the threshold, so a scroll that drifts a few pixels horizontally still
 * scrolls.
 */
export function SwipeDeck({
  renderPage, onStep, page, canGoForward = true, canGoBack = true,
}: Props) {
  const styles = useStyles();

  const [width, setWidth] = useState(0);
  const translateX = useSharedValue(0);

  /*
    Recentre when the page changes — after React has the new page, before the
    frame is drawn.

    The timing here is the whole trick and both obvious alternatives are wrong.
    A plain `useEffect` runs after the frame is committed, so for one frame the
    deck shows the new page still offset a full width sideways and you watch it
    snap into place. Writing during render fixes the flash but is exactly what
    Reanimated's strict mode warns about, and rightly: the render phase can be
    run more than once or thrown away entirely, and a shared value written
    there has already escaped React's control.

    `useLayoutEffect` is the one that is neither. It runs synchronously once
    the new page is in the tree and before anything is painted, so the page's
    first appearance is already centred and nothing is written mid-render.
  */
  useLayoutEffect(() => {
    translateX.value = 0;
    /*
      `translateX` is deliberately not a dependency. A Reanimated shared value
      is a stable ref for the life of the component, so it never changes and
      listing it would claim this is a value React owns and re-runs for. It is
      not — it lives on the UI thread, which is the entire point of it.
    */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const commit = (direction: -1 | 1) => onStep(direction);

  const pan = Gesture.Pan()
    // Sideways intent only. Without this the deck would claim every vertical
    // drag that starts on it and the screen would stop scrolling.
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onUpdate((event) => {
      if (width === 0) return;
      let next = event.translationX;
      /*
        Resistance past a blocked edge rather than a hard stop. A dead control
        is indistinguishable from a broken one; a page that gives a little and
        springs back says "there is nothing here" without needing a label.
      */
      if ((next < 0 && !canGoForward) || (next > 0 && !canGoBack)) next *= 0.18;
      translateX.value = next;
    })
    .onEnd((event) => {
      if (width === 0) return;
      const travelled = Math.abs(event.translationX) > width * COMMIT_FRACTION;
      const flicked = Math.abs(event.velocityX) > COMMIT_VELOCITY;
      const forward = event.translationX < 0;

      const allowed = forward ? canGoForward : canGoBack;
      if (!(travelled || flicked) || !allowed) {
        translateX.value = withSpring(0, { damping: 20, stiffness: 220, mass: 0.7 });
        return;
      }

      // Carry the page the rest of the way, then hand over. Recentring is not
      // done here — see the render-time adjustment above.
      translateX.value = withTiming(
        forward ? -width : width,
        { duration: 170 },
        (finished) => {
          if (finished) runOnJS(commit)(forward ? 1 : -1);
        },
      );
    });

  const slider = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <View
        style={styles.window}
        onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <Animated.View style={[styles.track, { width: width * 3, left: -width }, slider]}>
            {/*
              Each slot centres its page vertically.

              The three slots stretch to whichever page is tallest, and without
              this the shorter ones sit at the top of that space — so a deck
              holding a compact chart and a tall one showed the compact one
              riding high, out of line with anything positioned against the
              deck's own middle.
            */}
            <View style={[styles.slot, { width }]}>{renderPage(-1)}</View>
            <View style={[styles.slot, { width }]}>{renderPage(0)}</View>
            <View style={[styles.slot, { width }]}>{renderPage(1)}</View>
          </Animated.View>
        ) : (
          // Before the first layout there is no width to page across, so the
          // current page renders on its own and the deck measures itself
          // around it. This is also what gives the window its height.
          <View>{renderPage(0)}</View>
        )}
      </View>
    </GestureDetector>
  );
}

const useStyles = makeStyles((t) => ({
  /*
    `overflow: hidden` is what makes the neighbours invisible until they are
    dragged in. Without it both would sit beside the deck permanently.
  */
  window: { overflow: 'hidden' },
  track: { flexDirection: 'row' },
  slot: { justifyContent: 'center' },
}));
