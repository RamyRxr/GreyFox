import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { colors, radius, spacing, typography } from '@/theme';

/* ---------------------------------------------------------------- palette */

/** Hues per row, evenly spaced round the wheel. */
const COLUMNS = 8;
/**
 * Lightness for each row, darkest last.
 *
 * Saturation is held well below full on purpose. The app shows five or six of
 * these at once on the Today screen, and fully saturated colours at that
 * density read as a row of warning lights rather than one palette.
 */
const ROWS = [
  { lightness: 74, saturation: 46 },
  { lightness: 64, saturation: 52 },
  { lightness: 54, saturation: 50 },
  { lightness: 44, saturation: 44 },
];
/** A final row of neutrals, for categories that should not shout. */
const NEUTRALS = ['#e9e9ed', '#c7c9d4', '#a4a7b8', '#83879b', '#666a7d', '#4c4f63', '#3a3d4d', '#2b2d3a'];

/** Hex, because every colour in the app's theme is written that way. */
function hslToHex(hue: number, saturation: number, lightness: number): string {
  const s = saturation / 100;
  const l = lightness / 100;
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const secondary = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const offset = l - chroma / 2;

  const [r, g, b] = (() => {
    if (hue < 60) return [chroma, secondary, 0];
    if (hue < 120) return [secondary, chroma, 0];
    if (hue < 180) return [0, chroma, secondary];
    if (hue < 240) return [0, secondary, chroma];
    if (hue < 300) return [secondary, 0, chroma];
    return [chroma, 0, secondary];
  })();

  const channel = (value: number) =>
    Math.round((value + offset) * 255).toString(16).padStart(2, '0');

  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

/**
 * Every swatch, as rows — the honeycomb's shape comes from this grid.
 *
 * Built once at module scope rather than per render: it depends on nothing and
 * never changes, so a hook would only be memoising a constant.
 */
function buildPalette(): string[][] {
  const hueRows = ROWS.map(({ lightness, saturation }) =>
    Array.from({ length: COLUMNS }, (_, column) =>
      hslToHex((column * 360) / COLUMNS, saturation, lightness),
    ),
  );
  return [...hueRows, NEUTRALS];
}

const PALETTE = buildPalette();

/* -------------------------------------------------------------- geometry */

/** Distance from a cell's centre to any of its corners. */
const CELL_RADIUS = 19;
/** Breathing room, so neighbouring cells read as separate tiles. */
const GAP = 2.5;

/*
 * Pointy-top hexagons, laid out in offset rows.
 *
 * A pointy-top hexagon of radius r is `√3·r` across and `2r` tall. Rows overlap
 * vertically by a quarter of that height — the spacing is 1.5r, not 2r — and
 * every other row is pushed sideways by half a cell. That overlap is what makes
 * it a honeycomb rather than a grid of hexagons with gaps at the corners.
 */
const CELL_WIDTH = Math.sqrt(3) * CELL_RADIUS;
const ROW_SPACING = 1.5 * CELL_RADIUS;

function hexagonPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, corner) => {
    const angle = ((60 * corner - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`;
  }).join(' ');
}

/* ------------------------------------------------------------- component */

interface Props {
  /** The currently chosen colour, as `#rrggbb`. */
  value: string;
  onChange: (color: string) => void;
}

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

/**
 * A colour picker: every colour as a honeycomb, plus a hex field.
 *
 * The honeycomb is not decoration. A grid of squares has to choose between
 * lining hues up in columns or shades up in rows, and whichever it picks, the
 * other reading is lost. Offset rows put every cell against six neighbours
 * instead of four, so a colour sits among its relatives in both directions at
 * once and the eye can wander the palette rather than scan it.
 *
 * The hex field underneath exists because a palette, however large, is still a
 * closed set. Anyone matching a colour they already have — a chart elsewhere,
 * a brand, another app — needs to type it, and no number of cells substitutes
 * for that.
 */
export function ColorHoneycomb({ value, onChange }: Props) {
  /*
    The typed value is kept separately while it is being typed. Half a hex code
    is not a colour, and feeding "#3f" back as the swatch would flash the field
    through nonsense on the way to something valid.
  */
  const [typed, setTyped] = useState<string | null>(null);
  const hexText = typed ?? value;
  const hexIsValid = HEX_PATTERN.test(hexText);

  const rowCount = PALETTE.length;
  const width = CELL_WIDTH * COLUMNS + CELL_WIDTH / 2 + GAP;
  const height = ROW_SPACING * (rowCount - 1) + CELL_RADIUS * 2 + GAP;

  const chosen = value.toLowerCase();

  return (
    <View style={styles.wrap}>
      <Svg width={width} height={height}>
        {PALETTE.map((row, rowIndex) =>
          row.map((color, columnIndex) => {
            // Every other row steps half a cell sideways; that offset is the
            // honeycomb.
            const indent = rowIndex % 2 === 1 ? CELL_WIDTH / 2 : 0;
            const cx = indent + CELL_WIDTH / 2 + columnIndex * CELL_WIDTH + GAP / 2;
            const cy = CELL_RADIUS + rowIndex * ROW_SPACING + GAP / 2;
            const selected = color.toLowerCase() === chosen;

            return (
              <Polygon
                key={color + columnIndex}
                points={hexagonPoints(cx, cy, CELL_RADIUS - GAP / 2)}
                fill={color}
                // The selected cell is ringed rather than ticked: a tick needs
                // a contrasting colour, and there isn't one that works on every
                // swatch in the grid.
                stroke={selected ? colors.text : 'transparent'}
                strokeWidth={selected ? 2.5 : 0}
                onPress={() => {
                  setTyped(null);
                  onChange(color);
                }}
              />
            );
          }),
        )}
      </Svg>

      <View style={styles.hexRow}>
        <View
          style={[
            styles.preview,
            { backgroundColor: hexIsValid ? hexText : colors.inset },
          ]}
        />
        <TextInput
          style={[styles.hexInput, !hexIsValid && styles.hexInvalid]}
          value={hexText}
          onChangeText={(text) => {
            const next = text.startsWith('#') ? text : `#${text}`;
            setTyped(next);
            if (HEX_PATTERN.test(next)) onChange(next.toLowerCase());
          }}
          onBlur={() => setTyped(null)}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={7}
          placeholder="#9184d9"
          placeholderTextColor={colors.textFaint}
          accessibilityLabel="Colour hex code"
        />
      </View>

      <Text style={styles.hint}>
        Tap a colour, or type a hex code to match one you already use.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.md },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'stretch',
  },
  preview: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  hexInput: {
    flex: 1,
    ...typography.value,
    color: colors.text,
    paddingVertical: 9,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    fontVariant: ['tabular-nums'],
  },
  /* Red would read as an error; this just says "not a colour yet". */
  hexInvalid: { borderColor: colors.warm + '66' },
  hint: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textFaint,
    alignSelf: 'flex-start',
  },
});
