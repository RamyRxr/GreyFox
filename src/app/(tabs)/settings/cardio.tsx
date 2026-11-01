import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { SneakerMoveIcon, RecordIcon } from 'phosphor-react-native';

import {
  AddButton, Card, Row, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import { useCardioTypes } from '@/features/cardio';
import { useStrings, type Strings } from '@/i18n';
import { MAX_ACCURACY_M } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

/**
 * `settings-cardio`.
 *
 * As with General, the prototype's "Distance unit" and "Pace format" rows are
 * gone — the app is metric-only, so distances are kilometres and pace is
 * min/km, with nothing to configure.
 */
export default function CardioSettingsScreen() {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.settings;

  const router = useRouter();
  const types = useCardioTypes();

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle={t.tabs.settings} title={t.tabs.cardio} divider inline />

      <SectionDivider
        label={words.activities}
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={types.length > 0 ? String(types.length) : undefined}
      />

      <Card>
        {types.map((type) => (
          <Row
            key={type.id}
            label={type.name}
            sub={describeGoals(t, type.weeklyDistanceGoalM, type.weeklySessionGoal)}
            onPress={() => router.push(`/cardio/type/${type.id}`)}
          />
        ))}
      </Card>

      <AddButton label={words.addActivity} onPress={() => router.push('/cardio/type/new')} />

      <SectionDivider
        label={words.recording}
        icon={<RecordIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label={words.accuracyFilter}
          sub={words.accuracyHint(MAX_ACCURACY_M)}
          value={`${MAX_ACCURACY_M} m`}
        />
        <Row
          label={words.keepRoutes}
          sub={words.keepRoutesHint}
          value={words.on}
        />
      </Card>

      <Text style={styles.note}>{words.note}</Text>
    </Screen>
  );
}

function describeGoals(t: Strings, distanceM: number | null, sessions: number | null): string {
  const words = t.cardio.settings;
  const parts: string[] = [];
  if (distanceM) parts.push(words.distanceGoal(t.format.km(distanceM, 0)));
  if (sessions) parts.push(words.sessionGoal(sessions));
  return parts.length > 0 ? parts.join(' · ') : words.noGoal;
}

const useStyles = makeStyles((t) => ({
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
