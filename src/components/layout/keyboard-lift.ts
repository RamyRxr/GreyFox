import { useEffect, useState } from 'react';
import { Keyboard, Platform, type LayoutChangeEvent } from 'react-native';

/**
 * Why any of this exists.
 *
 * The activity is `adjustPan` — `app.json` sets it and the manifest carries it
 * — so the app itself does not resize when the keyboard opens. A `Modal` does
 * not get that: React Native builds every Modal as its own Android dialog and
 * calls `setSoftInputMode(SOFT_INPUT_ADJUST_RESIZE)` on it unconditionally, so
 * the one surface in the app that *cannot* be configured out of resizing is
 * the one every window is built on.
 *
 * The result is a window that collapses to whatever is left above the keyboard
 * the moment a field takes focus — a `full` window most of all, since it is
 * `flex: 1` inside the container being shrunk. Nothing is lost, but the whole
 * frame jumps and re-flows around the field you just touched.
 *
 * These two hooks are the way out: freeze the height the backdrop had *before*
 * the keyboard, so the window keeps its size, and lift it instead.
 */

export interface Frame {
  width: number;
  height: number;
}

/**
 * The size a view had before the keyboard took a bite out of it.
 *
 * A shrink at an unchanged width is the keyboard and is ignored; anything else
 * — the first layout, a rotation, a foldable opening — is a real size and
 * replaces it. That test is the whole trick, and it beats reading
 * `Dimensions.get('screen')` because it needs no guesses about status bars,
 * navigation bars or cut-outs: it is the measurement the view actually had.
 */
export function useStableFrame(): { frame: Frame; onLayout: (event: LayoutChangeEvent) => void } {
  const [frame, setFrame] = useState<Frame>({ width: 0, height: 0 });

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setFrame((current) => (
      width === current.width && height <= current.height ? current : { width, height }
    ));
  };

  return { frame, onLayout };
}

/**
 * How tall the keyboard is right now, or zero when it is down.
 *
 * `will` on iOS and `did` on Android, which is not a style choice: iOS reports
 * the keyboard before it animates, so a lift driven by it travels with the
 * keyboard, and Android has no `will` event at all.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(
      ios ? 'keyboardWillShow' : 'keyboardDidShow',
      (event) => setHeight(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      ios ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setHeight(0),
    );
    return () => { show.remove(); hide.remove(); };
  }, []);

  return height;
}

/**
 * How far a centred window has to rise for the keyboard to clear its foot.
 *
 * Centred in `frameHeight`, the window's bottom sits at `(frame + window) / 2`
 * and the keyboard's top at `frame - keyboard`. The difference, plus a gap, is
 * the lift — and it is clamped twice: never negative, and never so far that
 * the window's head leaves the screen. A window too tall to clear the keyboard
 * rises as far as it can and lets its own scroll view do the rest, which is
 * why the body pads itself by the keyboard height.
 */
export function windowLift(
  frameHeight: number,
  windowHeight: number,
  keyboard: number,
  gap: number,
): number {
  if (keyboard === 0 || frameHeight === 0 || windowHeight === 0) return 0;
  const wanted = (frameHeight + windowHeight) / 2 - (frameHeight - keyboard - gap);
  const headroom = (frameHeight - windowHeight) / 2 - gap;
  return Math.max(0, Math.min(wanted, Math.max(0, headroom)));
}
