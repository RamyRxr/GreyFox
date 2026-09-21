import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { colors, dataPalette, makeStyles, typography } from '@/theme';

/* ---------------------------------------------------------------- palette */

/**
 * What the picker offers: the eight data slots, then neutrals.
 *
 * **It used to generate its own ramp** — four rows of eight hues stepped
 * round the wheel by HSL, plus a neutral row. That was a colour picker, and
 * this is not one. A category's colour is a *series* colour: it lands on the
 * Home charts beside four others, and the eight in `dataPalette` are eight
 * because that set was validated adjacent-pair by adjacent-pair for
 * colourblind separation and for 3:1 against a card. A generated wheel
 * offers 32 colours, most of which fail one of those and none of which were
 * checked against the others.
 *
 * So the choice is the eight, and the honeycomb now says which eight rather
 * than implying the whole spectrum is available.
 *
 * The neutral row stays. "This category should not shout" is a real thing to
 * want — a catch-all bucket you log against daily but do not want dominating
 * a chart — and a grey is the honest way to say it. They are steps of the
 * app's own ramp rather than invented greys.
 */
function neutrals(): string[] {
  return [
    colors.neutral200,
    colors.neutral300,
    colors.neutral400,
    colors.neutral500,
    colors.neutral600,
    colors.neutral700,
    colors.neutral800,
    colors.surface,
  ];
}

/**
 * Every swatch, as rows — the honeycomb's shape comes from this grid.
 *
 * Four to a row so the eight read as two rows of related hues rather than
 * one long strip, and so the offset that makes a honeycomb has something to
 * offset against.
 *
 * **Built on call, not at module scope.** As a `const` the neutral row was
 * read while this file was being imported, when `colors` is still the dark
 * ramp — so the picker offered dark-mode greys to a user in light mode, and
 * stored whichever one they tapped. That is worse than looking wrong: the
 * chosen hex is written to the database, so a swatch picked from the frozen
 * row would have stayed dark on a light chart for good.
 *
 * The eight data slots are fixed in both schemes and could have stayed up
 * here; they are rebuilt alongside the neutrals so there is one rule for this
 * grid rather than two.
 */
function buildPalette(): string[][] {
  const grey = neutrals();
  return [
    [dataPalette[0], dataPalette[1], dataPalette[2], dataPalette[3]],
    [dataPalette[4], dataPalette[5], dataPalette[6], dataPalette[7]],
    grey.slice(0, 4),
    grey.slice(4),
  ];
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

  /*
    The typed value is kept separately while it is being typed. Half a hex code
    is not a colour, and feeding "#3f" back as the swatch would flash the field
    through nonsense on the way to something valid.
  */
  const [typed, setTyped] = useState<string | null>(null);
  const hexText = typed ?? value;
  const hexIsValid = HEX_PATTERN.test(hexText);

  /* Rebuilt per render so the neutral row follows the scheme in force. */
  const palette = buildPalette();

  const rowCount = palette.length;
  /* Widest row, plus the half-cell the offset rows are pushed out by. */
  const columns = Math.max(...palette.map((row) => row.length));
  const width = CELL_WIDTH * columns + CELL_WIDTH / 2 + GAP;
  const height = ROW_SPACING * (rowCount - 1) + CELL_RADIUS * 2 + GAP;

  const chosen = value.toLowerCase();

  return (
    <View style={styles.wrap}>
      <Svg width={width} height={height}>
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
          accessibilityLabel="Colour hex code"
        />
      </View>

      <Text style={styles.hint}>
        Tap a colour, or type a hex code to match one you already use.
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { alignItems: 'center', gap: t.spacing.md },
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
