import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon, ListBulletsIcon, MapTrifoldIcon } from 'phosphor-react-native';

import { WindowFrame } from '../layout/window-frame';
import { SectionDivider } from '../layout/section-divider';
import { ActivityChart } from './activity-chart';
import { RouteCarousel } from './route-carousel';
import { SessionCard } from './session-card';
import type { ActivityView } from './window-stack';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioSession, CardioType } from '@/types';

/** How many sessions the window lists before "See more". */
const SHOWN = 5;

interface Props {
  visible: boolean;
  type: CardioType;
  /** Every session, newest first; this window keeps its own activity's. */
  sessions: readonly CardioSession[];
  view: ActivityView;
  onChangeView: (view: ActivityView) => void;
  onClose: () => void;
  onDetails: (sessionId: string) => void;
  onSeeAll: () => void;
}

/**
 * One activity, full size: distance over time, its routes, and its sessions.
 *
 * The chart period, the offset and the carousel page live on the window
 * stack rather than in here. Opening a session's details closes this window
 * for as long as they are up — one native window at a time — and closing
 * them should find the chart and the carousel where they were left.
 */
export function ActivityWindow({
  visible, type, sessions, view, onChangeView, onClose, onDetails, onSeeAll,
}: Props) {
  const styles = useStyles();
  const own = sessions.filter((session) => session.cardioTypeId === type.id);

  return (
    <WindowFrame visible={visible} size="full" title={type.name} onClose={onClose}>
      <ActivityChart sessions={own} typeId={type.id} view={view} onChangeView={onChangeView} />

      <SectionDivider label="Routes" icon={<MapTrifoldIcon size={13} color={colors.accent} />} />
      {own.length > 0 ? (
        <RouteCarousel
          sessions={own}
          page={Math.min(view.page, own.length - 1)}
          onPageChange={(page) => onChangeView({ ...view, page })}
        />
      ) : (
        <Text style={styles.empty}>No {type.name.toLowerCase()} sessions yet. Their routes will be here.</Text>
      )}

      <SectionDivider
        label="Sessions"
        icon={<ListBulletsIcon size={13} color={colors.accent} />}
        value={String(own.length)}
      />
      <View style={styles.list}>
        {own.slice(0, SHOWN).map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            typeName={type.name}
            kind={type.kind}
            lead="distance"
            onDetails={() => onDetails(session.id)}
          />
        ))}
      </View>
      {own.length > SHOWN ? (
        <Pressable
          onPress={onSeeAll}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`See all ${own.length} ${type.name} sessions`}
        >
          <Text style={styles.moreLabel}>See more</Text>
          <CaretRightIcon size={13} color={colors.accent} weight="bold" />
        </Pressable>
      ) : null}
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  list: { gap: t.spacing.sm },
  empty: { ...typography.caption, fontSize: 12.5, color: t.colors.textMuted, textAlign: 'center' },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
  },
  pressed: { opacity: 0.6 },
  moreLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
}));
