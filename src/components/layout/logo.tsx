import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  size?: number;
  /** Shows the wordmark beside the head. */
  withName?: boolean;
}

/**
 * The GreyFox mark.
 *
 * Drawn as a path rather than shipped as an image so it recolours with the
 * theme, stays sharp at any density, and costs nothing in the bundle.
 *
 * Deliberately angular — the head reads as a fox at 20px, which a softer,
 * more literal silhouette does not.
 */
export function Logo({ size = 22, withName }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {/* Head and ears in one path, so the silhouette stays one shape. */}
        <Path
          d="M2.6 2.2l5 3.3A9.9 9.9 0 0 1 12 4.7c1.6 0 3.1.3 4.4.8l5-3.3-.7 5.6c1 1.4 1.5 3 1.5 4.7 0 4.7-4.3 8.6-10.2 9.5C6.1 21 1.8 17.1 1.8 12.4c0-1.7.5-3.3 1.5-4.7L2.6 2.2z"
          fill={colors.accent}
        />
        {/* Eyes and snout knocked out in the page colour. */}
        <Path
          d="M8.2 11.1h1.9M13.9 11.1h1.9"
          stroke={colors.bg}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
        <Path d="M12 13.9l-1.7 1.5h3.4L12 13.9z" fill={colors.bg} />
      </Svg>
      {withName ? <Text style={styles.name}>GreyFox</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: {
    ...typography.cardLabel,
    fontSize: 12,
    letterSpacing: 2,
    color: t.colors.textMuted,
    textTransform: 'uppercase',
  },
}));
