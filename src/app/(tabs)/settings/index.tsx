import { useRouter } from 'expo-router';
import {
  BarbellIcon, BowlFoodIcon, CarrotIcon, ChartLineUpIcon, ClockIcon, DownloadSimpleIcon,
  GearSixIcon, InfoIcon, SneakerMoveIcon, SquaresFourIcon,
} from 'phosphor-react-native';

import { Card, Row, Screen, ScreenHeader, SectionDivider } from '@/components';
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
      <SectionDivider
        label="GreyFox"
        icon={<InfoIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row label="Version" value="1.0.0" />
        <Row label="Current streak" value={`${streak} day${streak === 1 ? '' : 's'}`} />
        <Row label="Last backup" value="Never" sub="Nothing is stored on disk yet" />
      </Card>

      <SectionDivider
        label="App"
        icon={<GearSixIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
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

      <SectionDivider
        label="Domains"
        icon={<SquaresFourIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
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
        {/*
          The one description here that is a sentence rather than a list, so it
          is the one that ran to the chevron and got cut. Centred over two lines
          it reads as a caption under the name. See `Row.subCentred`.
        */}
        <Row
          label="Graphs"
          sub="What the Home charts draw, across every domain"
          subCentred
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
