import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  CaretRightIcon, ClockCounterClockwiseIcon, PlayIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import { Card, Screen, ScreenHeader, SectionDivider } from '@/components';
import { CardioWindows } from '@/components/cardio/cardio-windows';
import { InProgressCard } from '@/components/cardio/in-progress-card';
import { SessionCard } from '@/components/cardio/session-card';
import { useCloseWindowsOnBlur, useWindowStack } from '@/components/cardio/window-stack';
import { useActiveRecording, useCardioSessions, useCardioTypesById } from '@/features/cardio';
import { todayKey } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

/** How many earlier sessions History shows before "See all". */
const HISTORY = 5;

/**
 * Today's cardio: what is done, what is running, and the one way to start.
 *
 * The gym's start page is the model — a header, an icon, a line on where
 * the day stands, today's sessions, and the action — with one action instead
 * of three, because a cardio session has one way to begin: pick how you are
 * moving, set a target if you want one, and go.
 *
 * **History leaves out today.** Today's sessions are already above it, and
 * a list that showed them twice would read as twice the work.
 */
export default function TodayCardioScreen() {
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ live?: string }>();

  const windows = useWindowStack();
  useCloseWindowsOnBlur(windows);
  const active = useActiveRecording();
  const sessions = useCardioSessions();
  const typesById = useCardioTypesById();

  const today = todayKey();
  const doneToday = sessions.filter((session) => session.sessionDate === today);
  const history = sessions.filter((session) => session.sessionDate !== today).slice(0, HISTORY);

  /*
    Arriving from Today's Cardio card while a session runs opens it straight
    away: the card said "in progress", so the tap means "take me to it". The
    parameter is cleared once used, so coming back to this page later does not
    reopen a window that was closed on purpose.
  */
  const { open } = windows;
  const hasActive = active !== null;
  useEffect(() => {
    if (params.live !== '1') return;
    router.setParams({ live: undefined });
    if (hasActive) open({ kind: 'live' });
  }, [params.live, hasActive, open, router]);

  const headline = active
    ? 'Session in progress'
    : doneToday.length > 0 ? 'Another one?' : 'Nothing started yet';
  const intro = active
    ? 'Your session is still recording. Open it to pause, check your route, or finish.'
    : doneToday.length > 0
      ? 'Today is already logged below. Start another the same way and it files beside the first.'
      : "Let's get today's cardio going. Pick how you're moving (a walk, a run, a trail or a ride), set a target if you want one, and press Start.";

  const openDetails = (sessionId: string) => windows.open({ kind: 'details', sessionId });

  return (
    <>
      <Screen>
        <ScreenHeader variant="page" subtitle="Cardio" title="Today's workout" />

        <View style={styles.intro}>
          <View style={styles.introIcon}>
            <SneakerMoveIcon size={26} color={colors.accent} />
          </View>
          <Text style={styles.introTitle}>{headline}</Text>
          <Text style={styles.introBody}>{intro}</Text>
        </View>

        {/* Today's cards and the action, close together: they are one thought. */}
        <View style={styles.today}>
          {active ? (
            <InProgressCard active={active} onPress={() => windows.open({ kind: 'live' })} />
          ) : null}
          {doneToday.map((session) => {
            const type = typesById.get(session.cardioTypeId);
            return (
              <SessionCard
                key={session.id}
                session={session}
                typeName={type?.name ?? 'Cardio'}
                kind={type?.kind ?? 'walking'}
                lead="icon"
                onDetails={() => openDetails(session.id)}
              />
            );
          })}

          <Card>
            <Pressable
              style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
              onPress={() => windows.open(active ? { kind: 'live' } : { kind: 'start' })}
              accessibilityRole="button"
              accessibilityLabel={active ? 'Back to your session' : 'Pick cardio workout type'}
            >
              <View style={styles.pickIcon}>
                <PlayIcon size={18} color={colors.accent} weight="fill" />
              </View>
              <View style={styles.pickText}>
                <Text style={styles.pickTitle}>
                  {active ? 'Back to your session' : 'Pick cardio workout type'}
                </Text>
                <Text style={styles.pickSub}>
                  {active ? `${active.typeName} is still recording` : 'Walk, run, trail or ride'}
                </Text>
              </View>
              <CaretRightIcon size={15} color={colors.textFaint} />
            </Pressable>
          </Card>
        </View>

        <SectionDivider
          label="History"
          icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
        />
        {history.length === 0 ? (
          <Text style={styles.empty}>Earlier sessions will appear here.</Text>
        ) : (
          <View style={styles.list}>
            {history.map((session) => {
              const type = typesById.get(session.cardioTypeId);
              return (
                <SessionCard
                  key={session.id}
                  session={session}
                  typeName={type?.name ?? 'Cardio'}
                  kind={type?.kind ?? 'walking'}
                  lead="icon"
                  onDetails={() => openDetails(session.id)}
                />
              );
            })}
          </View>
        )}
        <Pressable
          onPress={() => router.navigate('/cardio')}
          style={({ pressed }) => [styles.seeAll, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="See all sessions on the Cardio tab"
        >
          <Text style={styles.seeAllLabel}>See all</Text>
          <CaretRightIcon size={13} color={colors.accent} weight="bold" />
        </Pressable>
      </Screen>

      <CardioWindows stack={windows} />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  intro: { alignItems: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.lg },
  introIcon: {
    width: 56,
    height: 56,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
    marginBottom: t.spacing.xs,
  },
  introTitle: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4, color: t.colors.text },
  introBody: {
    ...typography.caption,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: t.spacing.lg,
  },
  today: { gap: t.spacing.sm },
  list: { gap: t.spacing.sm },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.lg,
  },
  pressed: { opacity: 0.7 },
  pickIcon: {
    width: 42,
    height: 42,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  pickText: { flex: 1, gap: 2 },
  pickTitle: { ...typography.row, fontWeight: '600', color: t.colors.text },
  pickSub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  empty: { ...typography.caption, fontSize: 12.5, color: t.colors.textMuted, textAlign: 'center' },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
  },
  seeAllLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
}));
