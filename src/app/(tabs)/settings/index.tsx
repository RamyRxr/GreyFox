import { useRouter } from 'expo-router';
import {
  BarbellIcon, ChartLineUpIcon, DownloadSimpleIcon, ForkKnifeIcon, GearSixIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import { Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { colors } from '@/theme';

/** `settings` — the hub. Each domain configures itself on its own screen. */
export default function SettingsScreen() {
  const router = useRouter();
  const icon = (Icon: typeof GearSixIcon) => <Icon size={17} color={colors.textSecondary} />;

  return (
    <Screen>
      <ScreenHeader kicker="Preferences" title="Settings" />

      <Card>
        <CardLabel>App</CardLabel>
        <Row
          label="General"
          sub="Language, theme, week start, reminders"
          icon={icon(GearSixIcon)}
          onPress={() => router.push('/settings/general')}
        />
        <Row
          label="Backup & restore"
          sub="Export or import everything"
          icon={icon(DownloadSimpleIcon)}
          onPress={() => router.push('/settings/backup')}
        />
      </Card>

      <Card>
        <CardLabel>Domains</CardLabel>
        <Row
          label="Hours & graphs"
          sub="Colours, targets, what appears on the chart"
          icon={icon(ChartLineUpIcon)}
          onPress={() => router.push('/settings/home')}
        />
        <Row
          label="Nutrition"
          sub="Fields, units, daily targets"
          icon={icon(ForkKnifeIcon)}
          onPress={() => router.push('/settings/nutrition')}
        />
        <Row
          label="Gym"
          sub="Templates, rest timer, muscle groups"
          icon={icon(BarbellIcon)}
          onPress={() => router.push('/settings/gym')}
        />
        <Row
          label="Cardio"
          sub="Activities and weekly goals"
          icon={icon(SneakerMoveIcon)}
          onPress={() => router.push('/settings/cardio')}
        />
      </Card>
    </Screen>
  );
}
