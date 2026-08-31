import { useRouter } from 'expo-router';
import {
  BarbellIcon, BowlFoodIcon, CarrotIcon, ChartLineUpIcon, ClockIcon, DownloadSimpleIcon,
  GearSixIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import { Card, CardLabel, Row, Screen, ScreenHeader } from '@/components';
import { useStreak } from '@/features/settings';
import { colors } from '@/theme';

/** `settings` — the hub. Each domain configures itself on its own screen. */
export default function SettingsScreen() {
  const router = useRouter();
  const streak = useStreak();

  return (
    <Screen>
      <ScreenHeader variant="root" subtitle="Preferences" title="Settings" />

      {/*
        A status line at the top. The screen went straight into functional
        groups with no sense of what state the app was actually in.
      */}
      <Card>
        <CardLabel>GreyFox</CardLabel>
        <Row label="Version" value="1.0.0" />
        <Row label="Current streak" value={`${streak} day${streak === 1 ? '' : 's'}`} />
        <Row label="Last backup" value="Never" sub="Nothing is stored on disk yet" />
      </Card>

      <Card>
        <CardLabel>App</CardLabel>
        <Row
          label="General"
          sub="Language, theme, week start, reminders"
          icon={<GearSixIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/general')}
        />
        <Row
          label="Backup & restore"
          sub="Export or import everything"
          icon={<DownloadSimpleIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/backup')}
        />
      </Card>

      <Card>
        <CardLabel>Domains</CardLabel>
        <Row
          label="Hours"
          sub="Categories, their colours and daily targets"
          icon={<ClockIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/home')}
        />
        <Row
          label="Nutrition"
          sub="The values you track, their colours and targets"
          icon={<CarrotIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/nutrition')}
        />
        <Row
          label="Foods & Meals"
          sub="Ingredients per 100 g, and the recipes built from them"
          icon={<BowlFoodIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/foods-meals')}
        />
        <Row
          label="Graphs"
          sub="What the Home charts draw, across every domain"
          icon={<ChartLineUpIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/graphs')}
        />
        <Row
          label="Gym"
          sub="Templates, rest timer, muscle groups"
          icon={<BarbellIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/gym')}
        />
        <Row
          label="Cardio"
          sub="Activities and weekly goals"
          icon={<SneakerMoveIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/cardio')}
        />
      </Card>
    </Screen>
  );
}
