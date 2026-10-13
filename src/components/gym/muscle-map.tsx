import { useState } from 'react';
import { Text, View } from 'react-native';
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter';

import { bodyHighlights, muscleLabel } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  /** The muscles it works most, as anatomical slugs. */
  primary: readonly string[];
  /** The muscles it works as helpers. */
  secondary: readonly string[];
}

/** The figure's drawn size at scale 1 is 200 × 400, so front and back side by side need 400. */
const FIGURE_WIDTH = 200;
const GAP = 16;
/** Past this the pair stops growing: on a wide screen it would push the page down for nothing. */
const MAX_SCALE = 0.8;
/** How strong a helper muscle is coloured, as a hex alpha on the accent. */
const HELPER_ALPHA = '66';
/**
 * Every part the figures draw, so each can be given its colour here.
 *
 * The library's own parts carry fixed greys — a pale one for the head — and a
 * part's own colour wins over the `defaultFill` it offers, so left to itself
 * the figure ignores the theme and the head is a bright spot in dark mode.
 */
const PARTS: readonly Slug[] = [
  'abs', 'adductors', 'ankles', 'biceps', 'calves', 'chest', 'deltoids', 'feet',
  'forearm', 'gluteal', 'hair', 'hamstring', 'hands', 'head', 'knees', 'lower-back',
  'neck', 'obliques', 'quadriceps', 'tibialis', 'trapezius', 'triceps', 'upper-back',
];

/**
 * "Muscles worked": a front and a back figure with the muscles coloured in —
 * the main ones in the accent, the helpers lighter — and their names below.
 *
 * Drawn rather than pictured. The starting library's muscle pictures are
 * small, one muscle each; this shows every muscle at once, stays sharp at any
 * size, and follows light and dark mode. The figures come from
 * `react-native-body-highlighter`, drawn with the same SVG library as the
 * charts; `lib/muscles.ts` places each anatomical muscle on the region it
 * belongs to.
 *
 * It sizes itself to the card it is in, measured once it has laid out, so it
 * never overflows a narrow phone or sprawls on a wide one.
 */
export function MuscleMap({ primary, secondary }: Props) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);

  const scale = width > 0 ? Math.min(MAX_SCALE, (width - GAP) / (FIGURE_WIDTH * 2)) : 0;
  const helperTone = colors.accentFill + HELPER_ALPHA;
  // Intensity 2 is a main muscle, 1 a helper; every other part is the quiet base tone.
  const strength = new Map<string, number>(
    bodyHighlights(primary, secondary).map(({ region, intensity }) => [region, intensity]),
  );
  const tone = (slug: Slug) => {
    const intensity = strength.get(slug);
    if (intensity === 2) return colors.accentFill;
    if (intensity === 1) return helperTone;
    return colors.divider;
  };
  const data: ExtendedBodyPart[] = PARTS.map((slug) => ({ slug, color: tone(slug) }));

  const main = unique(primary.map(muscleLabel));
  const helpers = unique(secondary.map(muscleLabel)).filter((label) => !main.includes(label));

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={describe(main, helpers)}
    >
      {scale > 0 ? (
        <View style={styles.figures} importantForAccessibility="no-hide-descendants">
          {(['front', 'back'] as const).map((side) => (
            <Body
              key={side}
              data={data}
              side={side}
              scale={scale}
              border="none"
            />
          ))}
        </View>
      ) : null}

      <View style={styles.legend}>
        {main.length > 0 ? <LegendRow tone={colors.accentFill} title="Main" names={main} /> : null}
        {helpers.length > 0 ? <LegendRow tone={helperTone} title="Helps" names={helpers} /> : null}
      </View>
    </View>
  );
}

function LegendRow({ tone, title, names }: { tone: string; title: string; names: string[] }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View style={[styles.swatch, { backgroundColor: tone }]} />
      <Text style={styles.rowText}>
        <Text style={styles.rowTitle}>{title} </Text>
        {names.join(', ')}
      </Text>
    </View>
  );
}

function unique(labels: string[]): string[] {
  return [...new Set(labels)];
}

function describe(main: string[], helpers: string[]): string {
  const parts = [main.length > 0 ? `Main: ${main.join(', ')}` : '', helpers.length > 0 ? `Helps: ${helpers.join(', ')}` : ''];
  return `Muscles worked. ${parts.filter(Boolean).join('. ')}`;
}

const useStyles = makeStyles((t) => ({
  wrap: { padding: t.spacing.md, gap: t.spacing.md },
  figures: { flexDirection: 'row', justifyContent: 'center', gap: GAP },
  legend: { gap: t.spacing.xs },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  swatch: { width: 10, height: 10, borderRadius: 3, marginTop: 4 },
  rowText: { flex: 1, ...typography.caption, color: t.colors.textSecondary },
  rowTitle: { fontWeight: '600', color: t.colors.text },
}));
