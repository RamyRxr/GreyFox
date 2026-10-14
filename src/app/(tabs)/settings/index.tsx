import { useRouter } from 'expo-router';
import {
  BarbellIcon, BowlFoodIcon, CarrotIcon, ChartLineUpIcon, ClockIcon, DownloadSimpleIcon,
  GearSixIcon, InfoIcon, ShieldCheckIcon, SneakerMoveIcon, SquaresFourIcon,
} from 'phosphor-react-native';

import { Card, Row, Screen, ScreenHeader, SectionDivider } from '@/components';
import { APP_VERSION, useSettings, useStreak } from '@/features/settings';
import { backupAge, plural } from '@/lib';
import { useTheme } from '@/theme';

/**
 * `settings` — the hub. Each domain configures itself on its own screen.
 *
 * **It reads colour through `useTheme` rather than the module's `colors`, and
 * that is load-bearing.** This screen is a dozen rows and their icons and has
 * no `StyleSheet` of its own — so it had no `makeStyles` call, and
 * `makeStyles` is the thing that subscribes a component to the theme.
 *
 * Without a subscription it simply did not re-render when the scheme changed.
 * Every other screen did, because every other screen has styles; this one sat
 * in the tab stack still mounted, holding the palette it was last painted
 * with. The effect was that changing the theme from Settings → General and
 * coming back showed a page of light-mode icons on a dark page, corrected
 * only by a reload.
 *
 * `Toggle` has the same note on it for the same reason. Any component that
 * renders colour without styles is at risk of this, which is why
 * `scripts/check-theme.mjs` now fails on one.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const streak = useStreak();
  const { lastBackupAt } = useSettings();
  const { colors } = useTheme();

  return (
    <Screen>
      <ScreenHeader variant="root" subtitle="Preferences" title="Settings" divider />

      {/*
        A status line at the top. The screen went straight into functional
        groups with no sense of what state the app was actually in.
      */}
      <SectionDivider
        label="GreyFox"
        icon={<InfoIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row label="Version" value={APP_VERSION} />
        <Row label="Current streak" value={`${streak} ${plural(streak, 'day')}`} />
        <Row
          label="Last backup"
          value={backupAge(lastBackupAt)}
          sub={lastBackupAt === null
            ? 'Nothing has been exported yet'
            : 'Anything logged since is only on this phone'}
        />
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
        <Row
          label="About & credits"
          sub="Where the exercises, foods and maps come from, and the licences"
          icon={<InfoIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/about')}
        />
        <Row
          label="Privacy policy"
          sub="What stays on your phone, and what goes online"
          icon={<ShieldCheckIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/privacy')}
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
