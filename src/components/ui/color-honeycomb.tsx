import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { useStrings } from '@/i18n';
import { colors, dataPalette, makeStyles, typography } from '@/theme';

/* ---------------------------------------------------------------- palette */

/**
 * What the picker offers: the whole wheel in four shades, then greys from
 * white to black.
 *
 * **The full spectrum is back** (Ramy's call, 2026-09-25). On 2026-09-20 the
 * picker was cut to the eight `dataPalette` slots and two rows of the app's
 * own greys, on the argument that a category colour is a chart series and only
 * those eight were validated for colourblind separation. That argument is
 * still true of the *defaults* — a new category is assigned a slot from
 * `categoryColors`, never a colour from here — but it made the picker a list
 * of eight rather than a picker, and choosing is the point of opening one.
 *
 * So this is the pre-2026-09-20 wheel again: eight hues stepped evenly round
 * the wheel, in four rows of lightness, with saturation held below full so
 * that five or six of them on Today read as one palette rather than a row of
 * warning lights. The eight validated slots are still one tap away as the
 * defaults, and the hex field matches anything else.
 */

/** Hues per row, evenly spaced round the wheel. */
const COLUMNS = 8;

/** Lightness and saturation for each hue row, lightest first. */
const HUE_ROWS = [
  { lightness: 74, saturation: 46 },
  { lightness: 64, saturation: 52 },
  { lightness: 54, saturation: 50 },
  { lightness: 44, saturation: 44 },
];

/** Hex, because every colour the app stores is written that way. */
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
 * The grey row: pure white to pure black in even steps.
 *
 * Computed rather than written out. The old row was eight literal hexes that
 * stopped short of both ends, and it has to run the whole way now; and a hex
 * literal outside `src/theme/` is what `check:theme` exists to refuse.
 *
 * "This category should not shout" is a real thing to want — a catch-all
 * bucket logged daily that should not dominate a chart — and a grey is the
 * honest way to say it.
 */
function greys(): string[] {
  return Array.from({ length: COLUMNS }, (_, step) =>
    hslToHex(0, 0, 100 - (step * 100) / (COLUMNS - 1)),
  );
}

/**
 * Every swatch, as rows — the honeycomb's shape comes from this grid.
 *
 * **Built on call, not at module scope.** A `const` here is evaluated while
 * the file is imported, and on 2026-09-20 that froze a grey row read from the
 * theme to the dark ramp: a light-mode user picked a dark grey and it was
 * written to the database for good. Nothing below reads the theme any more —
 * the greys are computed — so there is nothing left to freeze, but the rule
 * stays, so a later change that does read the theme cannot bring the bug back.
 */
function buildPalette(): string[][] {
  const hueRows = HUE_ROWS.map(({ lightness, saturation }) =>
    Array.from({ length: COLUMNS }, (_, column) =>
      hslToHex((column * 360) / COLUMNS, saturation, lightness),
    ),
  );
  return [...hueRows, greys()];
}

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
  const styles = useStyles();
  const words = useStrings().ui.color;

  /*
    The typed value is kept separately while it is being typed. Half a hex code
    is not a colour, and feeding "#3f" back as the swatch would flash the field
    through nonsense on the way to something valid.
  */
  const [typed, setTyped] = useState<string | null>(null);
  const hexText = typed ?? value;
  const hexIsValid = HEX_PATTERN.test(hexText);

  /* Rebuilt per render — see `buildPalette` for why this is not a constant. */
  const palette = buildPalette();

  const rowCount = palette.length;
  /* Widest row, plus the half-cell the offset rows are pushed out by. */
  const columns = Math.max(...palette.map((row) => row.length));
  const width = CELL_WIDTH * columns + CELL_WIDTH / 2 + GAP;
  const height = ROW_SPACING * (rowCount - 1) + CELL_RADIUS * 2 + GAP;

  const chosen = value.toLowerCase();

  return (
    <View style={styles.wrap}>
      {/*
        Drawn at its natural size and scaled down to fit when it has to. Eight
        cells across is about 280 pt, wider than a dialog on a 320 pt phone;
        at a fixed width it ran off the sheet there. The viewBox keeps every
        cell's shape and its tap target in proportion as it shrinks.
      */}
      <View style={[styles.comb, { maxWidth: width, aspectRatio: width / height }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        {palette.map((row, rowIndex) =>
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
      </View>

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
          placeholder={dataPalette[0]}
          placeholderTextColor={colors.textFaint}
          accessibilityLabel={words.hexCode}
        />
      </View>

      <Text style={styles.hint}>{words.hint}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { alignItems: 'center', gap: t.spacing.md },
  comb: { width: '100%' },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    alignSelf: 'stretch',
  },
  preview: {
    width: 34,
    height: 34,
    borderRadius: t.radius.sm,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  hexInput: {
    flex: 1,
    ...typography.value,
    color: t.colors.text,
    paddingVertical: 9,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    fontVariant: ['tabular-nums'],
  },
  /* Red would read as an error; this just says "not a colour yet". */
  hexInvalid: { borderColor: t.colors.warm + '66' },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    alignSelf: 'flex-start',
  },
}));
