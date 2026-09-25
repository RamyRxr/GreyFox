import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  CalendarBlankIcon, CaretRightIcon, ClockCounterClockwiseIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import { Chip, ChipRow, Screen, ScreenHeader, SectionDivider } from '@/components';
import { ActivityCard } from '@/components/cardio/activity-card';
import { CardioWeekStrip } from '@/components/cardio/cardio-week-strip';
import { CardioWindows } from '@/components/cardio/cardio-windows';
import { FigureCard, FigureGrid } from '@/components/cardio/figure-card';
import { SessionCard } from '@/components/cardio/session-card';
import { useCloseWindowsOnBlur, useWindowStack } from '@/components/cardio/window-stack';
import { useCardioSessions, useCardioTypes, useCardioTypesById } from '@/features/cardio';
import { useSettings, useStreak } from '@/features/settings';
import {
  activityStats, formatDuration, formatKcal, formatKm, formatSpeed, periodDates,
  sessionsByDay, weekSummary,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { DateKey } from '@/types';

/** How many finished sessions Recent lists before "See more". */
const RECENT_SHOWN = 5;

/**
 * `cardio` — a week, the activities, and what you did.
 *
 * 1. **The week strip.** Gold rings on the days with a session; the arrows
 *    move a week at a time; a lit day opens its session.
 * 2. **That week, in figures** — distance, time, calories, average speed and
 *    time per cardio day — for every activity or just one. The figures follow
 *    the strip, so stepping back a week is how you read last week.
 * 3. **Activities**, one card each, opening the activity's own window.
 * 4. **Recent** — the sessions themselves, newest first.
 *
 * Recording lives in Today. This tab is where you look; that tab is where
 * you write — the split every other domain in the app follows.
 */
export default function CardioScreen() {
  const styles = useStyles();

  const settings = useSettings();
  const streak = useStreak();
  const types = useCardioTypes();
  const typesById = useCardioTypesById();
  const sessions = useCardioSessions();
  const windows = useWindowStack();
  useCloseWindowsOnBlur(windows);

  const [weekOffset, setWeekOffset] = useState(0);
  /** Null is "All", and the default. */
  const [filter, setFilter] = useState<string | null>(null);

  const byDay = useMemo(() => sessionsByDay(sessions), [sessions]);
  const counts = useMemo(
    () => new Map([...byDay].map(([date, list]) => [date, list.length])),
    [byDay],
  );

  /* The header counts this week, whatever week the strip is showing. */
  const thisWeek = weekSummary(sessions, periodDates('week', 0, settings.startOfWeek), null);
  const shownWeek = weekSummary(
    sessions,
    periodDates('week', weekOffset, settings.startOfWeek),
    filter,
  );

  const openDay = (date: DateKey) => {
    const onDay = byDay.get(date) ?? [];
    if (onDay.length === 1) windows.open({ kind: 'details', sessionId: onDay[0].id });
    else if (onDay.length > 1) windows.open({ kind: 'day', date });
  };

  return (
    <>
      <Screen>
        <ScreenHeader
          variant="root"
          title="Cardio"
          subtitle={
            thisWeek.sessions === 0
              ? 'Nothing logged this week'
              : `${thisWeek.sessions} session${thisWeek.sessions === 1 ? '' : 's'} this week`
          }
          streak={streak}
        />

        <CardioWeekStrip
          offset={weekOffset}
          weekStartsOn={settings.startOfWeek}
          sessionsOn={counts}
          onChangeOffset={setWeekOffset}
          onPressDay={openDay}
        />

        {/* ------------------------------------------------------ the week */}

        <View style={styles.week}>
          <ChipRow>
            <Chip label="All" selected={filter === null} onPress={() => setFilter(null)} />
            {types.map((type) => (
              <Chip
                key={type.id}
                label={type.name}
                selected={filter === type.id}
                onPress={() => setFilter(type.id)}
              />
            ))}
          </ChipRow>

          <FigureGrid>
            <FigureCard label="Distance" value={formatKm(shownWeek.distanceM, 1)} />
            <FigureCard label="Duration" value={formatDuration(shownWeek.durationSeconds)} />
            <FigureCard label="Calories burned" value={formatKcal(shownWeek.calories)} />
            <FigureCard
              label="Average speed"
              value={shownWeek.averageSpeedKmh === null ? '—' : formatSpeed(shownWeek.averageSpeedKmh)}
            />
            <FigureCard
              label="Average per cardio day"
              value={
                shownWeek.averageDurationPerDaySeconds === null
                  ? '—'
                  : formatDuration(shownWeek.averageDurationPerDaySeconds)
              }
              full
            />
          </FigureGrid>
        </View>

        {/* -------------------------------------------------- activities */}

        <SectionDivider
          label="Activities"
          icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
          value={types.length > 0 ? String(types.length) : undefined}
        />
        <View style={styles.list}>
          {types.map((type) => (
            <ActivityCard
              key={type.id}
              type={type}
              stats={activityStats(sessions, type.id)}
              onOpen={() => windows.open({
                kind: 'activity',
                typeId: type.id,
                view: { period: 'week', offset: 0, page: 0 },
              })}
            />
          ))}
        </View>

        {/* ------------------------------------------------------ recent */}

        <SectionDivider
          label="Recent"
          icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
        />
        {sessions.length === 0 ? (
          <View style={styles.empty}>
            <CalendarBlankIcon size={20} color={colors.textFaint} />
            <Text style={styles.emptyText}>
              No sessions yet. Start one from Today, and it shows up here.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.list}>
              {sessions.slice(0, RECENT_SHOWN).map((session) => {
                const type = typesById.get(session.cardioTypeId);
                return (
                  <SessionCard
                    key={session.id}
                    session={session}
                    typeName={type?.name ?? 'Cardio'}
                    kind={type?.kind ?? 'walking'}
                    lead="icon"
                    onDetails={() => windows.open({ kind: 'details', sessionId: session.id })}
                  />
                );
              })}
            </View>
            <Pressable
              onPress={() => windows.open({ kind: 'all', typeId: null })}
              style={({ pressed }) => [styles.more, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="See all cardio sessions"
            >
              <Text style={styles.moreLabel}>See more</Text>
              <CaretRightIcon size={13} color={colors.accent} weight="bold" />
            </Pressable>
          </>
        )}
      </Screen>

      <CardioWindows stack={windows} />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  week: { gap: t.spacing.md },
  list: { gap: t.spacing.sm },
  empty: { alignItems: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.lg },
  emptyText: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },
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
