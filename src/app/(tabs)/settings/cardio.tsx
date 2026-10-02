import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { SneakerMoveIcon, RecordIcon } from 'phosphor-react-native';

import {
  AddButton, Card, Row, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import { useCardioTypes } from '@/features/cardio';
import { formatKm, MAX_ACCURACY_M, plural } from '@/lib';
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

  const router = useRouter();
  const types = useCardioTypes();

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Cardio" divider inline />

      <SectionDivider
        label="Activities"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={types.length > 0 ? String(types.length) : undefined}
      />

      <Card>
        {types.map((type) => (
          <Row
            key={type.id}
            label={type.name}
            sub={describeGoals(type.weeklyDistanceGoalM, type.weeklySessionGoal)}
            onPress={() => router.push(`/cardio/type/${type.id}`)}
          />
        ))}
      </Card>

      <AddButton label="Add activity" onPress={() => router.push('/cardio/type/new')} />

      <SectionDivider
        label="Recording"
        icon={<RecordIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Row
          label="GPS accuracy filter"
          sub={`Discards fixes worse than ${MAX_ACCURACY_M} m so distance is not inflated`}
          value={`${MAX_ACCURACY_M} m`}
        />
        <Row
          label="Keep route data"
          sub="Every session stores its full track for the map"
          value="On"
        />
      </Card>

      <Text style={styles.note}>
        Distances are kilometres and pace is min/km throughout — the app is
        metric only.
      </Text>
    </Screen>
  );
}

function describeGoals(distanceM: number | null, sessions: number | null): string {
  const parts: string[] = [];
  if (distanceM) parts.push(`${formatKm(distanceM, 0)}/week`);
  if (sessions) parts.push(`${sessions} ${plural(sessions, 'session')}/week`);
  return parts.length > 0 ? parts.join(' · ') : 'No weekly goal';
}

const useStyles = makeStyles((t) => ({
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
