import { useEffect, useRef, useState } from 'react';
import { Text, TextStyle, View, type StyleProp } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { colors, makeStyles, springs } from '@/theme';

interface Props {
  /** The whole string, separators included: `"01:23:45"`. */
  value: string;
  fontSize?: number;
  color?: string;
  weight?: TextStyle['fontWeight'];
  /**
   * Which way a changing digit travels.
   *
   * `dynamic` compares the two digits, so a counter going up rolls up and one
   * going down rolls down. A rest timer counting to zero should be `down`
   * regardless, because 10 → 09 is a decrease even though 0 < 9.
   */
  direction?: 'dynamic' | 'up' | 'down';
  style?: StyleProp<TextStyle>;
}

/**
 * A clock whose digits roll rather than blink.
 *
 * Ported from a web component built on `motion/react`; the mechanism is the
 * same and the implementation is not, because there is no DOM here. Reanimated
 * runs the springs on the UI thread, which matters more on a phone than it did
 * on the web — the digit that changes every second must not compete with
 * whatever JavaScript is doing.
 *
 * **Everything is fixed width.** Digits are laid out in `tabular-nums` cells
 * sized from the font, so a `1` occupies exactly what an `8` does. Without
 * that the whole clock breathes in and out once a second, which is far more
 * distracting than the rolling it was meant to replace.
 *
 * The web original also blurred the outgoing digit. That is left out rather
 * than faked: blur on text is expensive on Android and the effect survives
 * without it, since the movement and the fade carry it.
 */
export function AnimatedDigits({
  value,
  fontSize = 34,
  color = colors.text,
  weight = '700',
  direction = 'dynamic',
  style,
}: Props) {
  const styles = useStyles();

  const chars = value.split('');

  return (
    <View style={styles.row} accessibilityLabel={value} accessible>
      {chars.map((char, index) => (
        <Cell
          // Index as key is correct here and nowhere else: position in a clock
          // is stable and meaningful — the third character is always the same
          // slot. Keying by the character itself would remount the cell on
          // every change, which is exactly what has to be avoided.
          key={index}
          char={char}
          fontSize={fontSize}
          color={color}
          weight={weight}
          direction={direction}
          style={style}
        />
      ))}
    </View>
  );
}

/** Digit glyphs sit in a cell this wide, as a fraction of the font size. */
const DIGIT_WIDTH_RATIO = 0.6;
/** How far a digit travels, as a fraction of the font size. */
const TRAVEL_RATIO = 0.85;

function Cell({
  char, fontSize, color, weight, direction, style,
}: {
  char: string;
  fontSize: number;
  color: string;
  weight: TextStyle['fontWeight'];
  direction: 'dynamic' | 'up' | 'down';
  style?: StyleProp<TextStyle>;
}) {
  const styles = useStyles();

  const isDigit = /\d/.test(char);

  /**
   * Both faces stay mounted for the life of the cell.
   *
   * The web version mounted and unmounted the outgoing digit through
   * `AnimatePresence`. Doing that here would allocate and drop a view every
   * second for every digit — eight views a second on a running clock. Two
   * permanent layers that swap roles cost nothing and cannot leak.
   */
  const [faces, setFaces] = useState({ front: char, back: char, liveIsFront: true });
  const previous = useRef(char);

  const progress = useSharedValue(1);
  const travel = fontSize * TRAVEL_RATIO;
  const rising = useSharedValue(1);

  useEffect(() => {
    if (!isDigit) return;
    const prev = previous.current;
    previous.current = char;
    if (char === prev) return;

    const up =
      direction === 'dynamic'
        ? !/\d/.test(prev) || Number(char) > Number(prev)
        : direction === 'up';

    rising.value = up ? 1 : -1;
    // Which layer is live lives in state, not a ref, so the swap and the new
    // character land in the same update. Held in a ref it would have to be
    // read back during render, which React explicitly warns against and which
    // breaks the moment rendering is interrupted and retried.
    setFaces((current) => {
      const liveIsFront = !current.liveIsFront;
      return liveIsFront
        ? { front: char, back: current.back, liveIsFront }
        : { front: current.front, back: char, liveIsFront };
    });

    // Snap to the start of the travel, then spring home. Setting the value
    // outright rather than animating to it is what makes the incoming digit
    // appear already in motion instead of easing in from nowhere.
    progress.value = 0;
    progress.value = withSpring(1, springs.lively);
  }, [char, isDigit, direction, progress, rising]);

  const liveStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: (1 - progress.value) * travel * rising.value },
      { scale: 0.72 + progress.value * 0.28 },
    ],
  }));

  const deadStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateY: -progress.value * travel * rising.value },
      { scale: 1 - progress.value * 0.28 },
    ],
  }));

  const textStyle = [styles.glyph, { fontSize, color, fontWeight: weight }, style];

  if (!isDigit) {
    // Separators are narrower than digits and never animate, so they get their
    // own width — a colon padded to a digit's width leaves visible gaps.
    return (
      <View style={{ height: fontSize * 1.25, justifyContent: 'center' }}>
        <Text style={textStyle}>{char}</Text>
      </View>
    );
  }

  return (
    <View
      style={{
        width: fontSize * DIGIT_WIDTH_RATIO,
        height: fontSize * 1.25,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={[styles.layer, faces.liveIsFront ? liveStyle : deadStyle]}
        pointerEvents="none"
      >
        <Text style={textStyle}>{faces.front}</Text>
      </Animated.View>
      <Animated.View
        style={[styles.layer, faces.liveIsFront ? deadStyle : liveStyle]}
        pointerEvents="none"
      >
        <Text style={textStyle}>{faces.back}</Text>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  layer: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: {
    textAlign: 'center',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
}));
