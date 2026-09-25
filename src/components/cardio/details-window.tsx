import { Text, useWindowDimensions, View } from 'react-native';
import {
  ChartBarIcon, FireIcon, GaugeIcon, MapTrifoldIcon, TimerIcon,
} from 'phosphor-react-native';

import { WindowFrame } from '../layout/window-frame';
import { SectionDivider } from '../layout/section-divider';
import { CardioRouteMap } from './route-map';
import { SessionFigures } from './session-figures';
import { CalorieChart, SplitsChart, SpeedChart } from './session-charts';
import { useSessionSeries } from '@/features/cardio';
import { formatFullDate, formatTimeOfDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioKind, CardioSession } from '@/types';

interface Props {
  visible: boolean;
  session: CardioSession;
  typeName: string;
  kind: CardioKind;
  onClose: () => void;
}

/**
 * One finished session in full: the route, the figures, and three charts.
 *
 * Everything drawn here is derived on read from the saved points and the row
 * (`useSessionSeries`) — speed per minute, the calorie curve, the splits. A
 * stored copy of any of them would go stale the first time a session was
 * corrected, and nothing would say so.
 */
export function DetailsWindow({ visible, session, typeName, kind, onClose }: Props) {
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const series = useSessionSeries(session, kind);

  return (
    <WindowFrame
      visible={visible}
      size="full"
      title={formatFullDate(session.sessionDate)}
      subtitle={`${typeName} · ${formatTimeOfDay(session.startedAt)}`}
      onClose={onClose}
    >
      {series.hasRoute ? (
        <CardioRouteMap points={series.points} mode="fit" height={Math.round(height * 0.3)} />
      ) : (
        <NoRoute height={Math.round(height * 0.18)} />
      )}

      <SessionFigures session={session} />

      {series.hasRoute ? (
        <>
          <SectionDivider label="Speed" icon={<GaugeIcon size={13} color={colors.accent} />} />
          <SpeedChart speed={series.speed} />
        </>
      ) : null}

      {session.durationSeconds > 0 ? (
        <>
          <SectionDivider label="Calories" icon={<FireIcon size={13} color={colors.accent} />} />
          <CalorieChart curve={series.calories} />
        </>
      ) : null}

      {series.hasRoute ? (
        <>
          <SectionDivider label="Time per km" icon={<TimerIcon size={13} color={colors.accent} />} />
          {series.splits.length > 0 ? (
            <SplitsChart splits={series.splits} />
          ) : (
            <Text style={styles.empty}>Too short for a split: under 10 m of route.</Text>
          )}
        </>
      ) : (
        <>
          <SectionDivider
            label="Speed and splits"
            icon={<ChartBarIcon size={13} color={colors.textSecondary} />}
          />
          <Text style={styles.empty}>
            None for this session. Speed per minute and time per km are measured from the
            route, and this session has none.
          </Text>
        </>
      )}
    </WindowFrame>
  );
}

/** Instead of an empty map: location was refused or never found, so there is no route to draw. */
function NoRoute({ height }: { height: number }) {
  const styles = useStyles();
  return (
    <View style={[styles.noRoute, { height }]}>
      <MapTrifoldIcon size={22} color={colors.textFaint} />
      <Text style={styles.noRouteTitle}>No route recorded</Text>
      <Text style={styles.noRouteHint}>Location was not available while this session ran.</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  empty: {
    ...typography.caption,
    fontSize: 12.5,
    lineHeight: 17,
    color: t.colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: t.spacing.lg,
  },
  noRoute: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderStyle: 'dashed',
  },
  noRouteTitle: { ...typography.row, color: t.colors.textSecondary },
  noRouteHint: { ...typography.caption, fontSize: 12, color: t.colors.textFaint, textAlign: 'center' },
}));
