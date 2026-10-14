import { useRouter } from 'expo-router';
import { Linking, Text } from 'react-native';
import {
  BarbellIcon, BowlFoodIcon, InfoIcon, MapTrifoldIcon, ScalesIcon, ShieldCheckIcon,
} from 'phosphor-react-native';

import { Card, Row, Screen, ScreenHeader, SectionDivider } from '@/components';
import { APP_VERSION } from '@/features/settings';
import { OPEN_SOURCE_LICENCES } from '@/features/settings/licences-data';
import { colors, makeStyles, typography } from '@/theme';

/**
 * `settings-about` — what the app is built from, and who to thank for it.
 *
 * **The exercise credit is a condition, not a courtesy.** The starting
 * library's 643 exercises and their pictures come from RepDB, whose licence
 * allows them inside an app on one condition: a visible link reading
 * "Exercise data by RepDB (repdb.co)" on an about or credits screen. That
 * licence also asks for its content to be called information rather than
 * medical advice, which is the line under it.
 *
 * The map's credit is the same kind of thing: OpenStreetMap's data and
 * OpenMapTiles' style ask for it wherever their tiles are shown, which the map
 * itself also does in its corner.
 */
export default function AboutScreen() {
  const styles = useStyles();
  const router = useRouter();

  // A link nothing on the phone can open is not worth an error; the text says where it goes.
  const open = (url: string) => { Linking.openURL(url).catch(() => undefined); };

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="About" divider inline />

      <Card>
        <Row label="GreyFox" value={`Version ${APP_VERSION}`} />
        <Row label="Made by" value="Ramy (RamyRxr)" />
      </Card>

      <SectionDivider label="Credits" icon={<InfoIcon size={13} color={colors.textSecondary} />} />

      <Card>
        <Row
          label="Exercise data by RepDB (repdb.co)"
          sub="The 643 exercises in the starting library, their steps, muscles and pictures"
          icon={<BarbellIcon size={17} color={colors.accent} />}
          onPress={() => open('https://repdb.co')}
          chevron
        />
        <Row
          label="Food values: USDA FoodData Central"
          sub="184 of the 200 starting foods; the rest from home recipes or a label"
          icon={<BowlFoodIcon size={17} color={colors.textSecondary} />}
          onPress={() => open('https://fdc.nal.usda.gov')}
          chevron
        />
        <Row
          label="Maps © OpenStreetMap contributors"
          sub="Tiles by OpenFreeMap, map style © OpenMapTiles"
          icon={<MapTrifoldIcon size={17} color={colors.textSecondary} />}
          onPress={() => open('https://www.openstreetmap.org/copyright')}
          chevron
        />
      </Card>

      <Text style={styles.note}>
        Exercise information is for general guidance and is not medical advice. Check with a
        doctor before starting a new training programme.
      </Text>

      <SectionDivider label="Legal" icon={<ScalesIcon size={13} color={colors.textSecondary} />} />

      <Card>
        <Row
          label="Privacy policy"
          sub="What stays on your phone, and the two things that go online"
          icon={<ShieldCheckIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/privacy')}
          chevron
        />
        <Row
          label="Open-source licences"
          sub={`The ${OPEN_SOURCE_LICENCES.length} packages GreyFox is built on`}
          icon={<ScalesIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/licences')}
          chevron
        />
      </Card>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  note: {
    ...typography.caption,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: t.spacing.md,
  },
}));
