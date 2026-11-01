import { useRouter } from 'expo-router';
import {
  BarbellIcon, BowlFoodIcon, CarrotIcon, ChartLineUpIcon, ClockIcon, DownloadSimpleIcon,
  GearSixIcon, InfoIcon, ShieldCheckIcon, SneakerMoveIcon, SquaresFourIcon,
} from 'phosphor-react-native';

import { Card, Row, Screen, ScreenHeader, SectionDivider } from '@/components';
import { APP_VERSION, useSettings, useStreak } from '@/features/settings';
import { useStrings } from '@/i18n';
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
  const t = useStrings();
  const words = t.settings.hub;

  return (
    <Screen>
      <ScreenHeader variant="root" subtitle={words.subtitle} title={t.tabs.settings} divider />

      {/*
        A status line at the top. The screen went straight into functional
        groups with no sense of what state the app was actually in.
      */}
      <SectionDivider
        label="GreyFox"
        icon={<InfoIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row label={words.version} value={APP_VERSION} />
        <Row label={words.streak} value={words.streakDays(streak)} />
        <Row
          label={words.lastBackup}
          value={t.dates.backupAge(lastBackupAt)}
          sub={lastBackupAt === null
            ? words.neverExported
            : words.onlyOnPhone}
        />
      </Card>

      <SectionDivider
        label={words.app}
        icon={<GearSixIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={t.settings.general.title}
          sub={words.generalSub}
          icon={<GearSixIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/general')}
        />
        <Row
          label={words.backup}
          sub={words.backupSub}
          icon={<DownloadSimpleIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/backup')}
        />
        <Row
          label={words.about}
          sub={words.aboutSub}
          icon={<InfoIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/about')}
        />
        <Row
          label={words.privacy}
          sub={words.privacySub}
          icon={<ShieldCheckIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/privacy')}
        />
      </Card>

      <SectionDivider
        label={words.domains}
        icon={<SquaresFourIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={words.hours}
          sub={words.hoursSub}
          icon={<ClockIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/home')}
        />
        <Row
          label={words.nutrition}
          sub={words.nutritionSub}
          icon={<CarrotIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/nutrition')}
        />
        <Row
          label={words.foodsMeals}
          sub={words.foodsMealsSub}
          icon={<BowlFoodIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/foods-meals')}
        />
        {/*
          The one description here that is a sentence rather than a list, so it
          is the one that ran to the chevron and got cut. Centred over two lines
          it reads as a caption under the name. See `Row.subCentred`.
        */}
        <Row
          label={words.graphs}
          sub={words.graphsSub}
          subCentred
          icon={<ChartLineUpIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/graphs')}
        />
        <Row
          label={words.gym}
          sub={words.gymSub}
          icon={<BarbellIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/gym')}
        />
        <Row
          label={words.cardio}
          sub={words.cardioSub}
          icon={<SneakerMoveIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/settings/cardio')}
        />
      </Card>
    </Screen>
  );
}
