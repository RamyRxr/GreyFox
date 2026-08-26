import { memo, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { colors } from '@/theme';

/** A glyph is rows of columns; 1 is lit, 0 is not. Seven rows, always. */
type Glyph = number[][];

const ROWS = 7;

/**
 * 5×7 digits — the classic dot-matrix cell, and the smallest grid in which
 * every digit stays unambiguous. Dropping to 5×5 makes 6 and 8 collide.
 */
const DIGITS: Glyph[] = [
  [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  [[0,0,1,0,0],[0,1,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,1,1,1,0]],
  [[0,1,1,1,0],[1,0,0,0,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,1,0,0,0],[1,1,1,1,1]],
  [[0,1,1,1,0],[1,0,0,0,1],[0,0,0,0,1],[0,0,1,1,0],[0,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  [[0,0,0,1,0],[0,0,1,1,0],[0,1,0,1,0],[1,0,0,1,0],[1,1,1,1,1],[0,0,0,1,0],[0,0,0,1,0]],
  [[1,1,1,1,1],[1,0,0,0,0],[1,1,1,1,0],[0,0,0,0,1],[0,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  [[0,1,1,1,0],[1,0,0,0,0],[1,0,0,0,0],[1,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  [[1,1,1,1,1],[0,0,0,0,1],[0,0,0,1,0],[0,0,1,0,0],[0,1,0,0,0],[0,1,0,0,0],[0,1,0,0,0]],
  [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,0]],
  [[0,1,1,1,0],[1,0,0,0,1],[1,0,0,0,1],[0,1,1,1,1],[0,0,0,0,1],[0,0,0,0,1],[0,1,1,1,0]],
];

/** One column wide, so the clock does not read as three separate numbers. */
const COLON: Glyph = [[0],[0],[1],[0],[1],[0],[0]];
const SPACE: Glyph = [[0],[0],[0],[0],[0],[0],[0]];

function glyphFor(char: string): Glyph {
  if (char >= '0' && char <= '9') return DIGITS[Number(char)];
  if (char === ':') return COLON;
  return SPACE;
}

interface Props {
  /** `"01:23:45"`. Anything that is not a digit or a colon renders blank. */
  value: string;
  /** Diameter of one dot. The whole display scales from this. */
  dotSize?: number;
  /** Space between dots, and between glyphs (glyphs get double). */
  gap?: number;
  color?: string;
  /** Unlit dots. Present rather than absent — see below. */
  offColor?: string;
}

/**
 * A dot-matrix clock.
 *
 * Ported from a web SVG matrix component. The reason it works as a timer is
 * that **the unlit dots are drawn too**. A display that only draws the lit
 * dots is just a blocky font; drawing the whole grid at low opacity makes it
 * read as a physical panel with segments switching on and off, which is what
 * makes a changing number feel mechanical instead of merely animated.
 *
 * **Each glyph is memoised separately.** A running clock re-renders once a
 * second, and the full grid is over two hundred circles — re-rendering all of
 * them every second on a phone is real work for no reason. Only the seconds
 * digit actually changes each tick, so memoising per character means about
 * thirty-five circles are touched per second instead of two hundred and
 * twenty. The position of each glyph is fixed, so the memo never misses.
 */
export function MatrixClock({
  value,
  dotSize = 4,
  gap = 2,
  color = colors.accent,
  offColor = colors.divider,
}: Props) {
  const pitch = dotSize + gap;

  // Lay the glyphs out left to right, recording where each one starts. Done
  // once per string *shape* rather than per render of each glyph.
  const { placements, width } = useMemo(() => {
    let x = 0;
    const out: { char: string; x: number; key: string }[] = [];
    value.split('').forEach((char, index) => {
      out.push({ char, x, key: `${index}` });
      // A colon is one column but needs air on both sides, or the two number
      // groups fuse into one six-digit block.
      const columns = glyphFor(char)[0].length;
      x += columns * pitch + (char === ':' ? pitch * 2 : pitch);
    });
    return { placements: out, width: Math.max(0, x - pitch) };
  }, [value, pitch]);

  const height = ROWS * pitch - gap;

  return (
    <View accessibilityLabel={value} accessible>
      <Svg width={width} height={height}>
        {placements.map(({ char, x, key }) => (
          <MatrixGlyph
            key={key}
            char={char}
            x={x}
            dotSize={dotSize}
            pitch={pitch}
            color={color}
            offColor={offColor}
          />
        ))}
      </Svg>
    </View>
  );
}

const MatrixGlyph = memo(function MatrixGlyph({
  char, x, dotSize, pitch, color, offColor,
}: {
  char: string;
  x: number;
  dotSize: number;
  pitch: number;
  color: string;
  offColor: string;
}) {
  const glyph = glyphFor(char);
  const radius = dotSize / 2;

  return (
    <G translateX={x}>
      {glyph.map((row, rowIndex) =>
        row.map((lit, columnIndex) => (
          <Circle
            key={`${rowIndex}-${columnIndex}`}
            cx={columnIndex * pitch + radius}
            cy={rowIndex * pitch + radius}
            r={radius}
            fill={lit ? color : offColor}
            // Unlit dots are visible but barely — enough to read as a panel,
            // not enough to compete with the number.
            opacity={lit ? 1 : 0.35}
          />
        )),
      )}
    </G>
  );
});
