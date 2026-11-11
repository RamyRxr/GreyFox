import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import logoMark from '../../../assets/images/logo.png';
import { makeStyles, typography } from '@/theme';

/**
 * The mark's width divided by its height. `scripts/make-icons.mjs` prints this
 * when it writes `logo.png`; change the two together.
 */
const MARK_ASPECT = 0.6625;

interface Props {
  /** The mark's height. Its width follows: the fox is taller than it is wide. */
  size?: number;
  /** Shows the wordmark beside the mark. */
  withName?: boolean;
}

/**
 * The GreyFox mark: the silver fox from the logo, as a picture.
 *
 * It used to be a path drawn in the theme's accent colour. The logo is
 * metallic artwork with its own light and shade, so it does not recolour: it
 * is the same in both themes, and it reads on the dark surface and the light
 * one because the artwork carries its own dark outline and silver rim.
 *
 * The same picture is cut into the app icon and the splash by
 * `scripts/make-icons.mjs`, so the three are always one fox.
 */
export function Logo({ size = 22, withName }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.row}>
      <Image
        source={logoMark}
        style={{ height: size, aspectRatio: MARK_ASPECT }}
        contentFit="contain"
        accessible={false}
      />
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
