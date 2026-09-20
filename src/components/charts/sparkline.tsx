import { View } from 'react-native';

import { colors, makeStyles } from '@/theme';

interface Props {
  values: number[];
  color?: string;
  height?: number;
  /** Bar width. Wider bars suit a hero summary; the default suits a list row. */
  width?: number;
}

/**
 * A tiny trend, embedded in a list row.
 *
 * Scanning a history list of numbers tells you what happened; a seven-point
 * shape tells you which way it is going. Drawn as thin bars rather than a
 * polyline because an SVG path per row is a lot of work for something ten
 * pixels tall, and at this size the two read identically.
 */
export function Sparkline({ values, color = colors.accent, height = 18, width = 3 }: Props) {
  const styles = useStyles();

  if (values.length === 0) return null;

  const max = Math.max(...values, 1);

  return (
    <View style={[styles.wrap, { height }]}>
      {values.map((value, index) => (
        <View
          key={index}
          style={[
            styles.bar,
            {
              width,
              // A floor of 2px so an empty day is still visible as a gap
              // rather than vanishing into the background.
              height: Math.max(2, (value / max) * height),
              backgroundColor: value === 0 ? colors.divider : color,
              opacity: index === values.length - 1 ? 1 : 0.55,
            },
          ]}
        />
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { borderRadius: t.radius.pill },
}));
