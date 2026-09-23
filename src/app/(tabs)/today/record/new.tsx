import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  ClockCounterClockwiseIcon, FlagIcon, PlayIcon, PlusIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  Card, Chip, ChipRow, EmptyState, Field, ProgressBar, Screen, ScreenHeader,
  SectionDivider, Segmented,
} from '@/components';
import { useCardioSessions, useCardioTypes, useCardioWeek } from '@/features/cardio';
import { useSettings } from '@/features/settings';
import {
  formatDuration, formatKm, formatPace, paceSecondsPerKm, parseNumber, relativeDay,
} from '@/lib';
import { colors, innerEdge, makeStyles, typography } from '@/theme';

/**
 * What kind of target, if any.
 *
 * **This used to be five chips in one row, and three of them were the same
 * button.** `Free run`, `30 min` and `45 min` all set the distance field to
 * the empty string, because a distance was the only thing the screen could
 * send to the recorder — so the two time chips looked selectable, reported
 * themselves as selected, and changed nothing. `cardio_sessions` has had a
 * `target_duration_seconds` column the whole time; nothing was ever written
 * to it.
 *
 * Splitting the *kind* of target from its value is what makes that
 * unrepresentable. A target is now one of three shapes, each with its own
 * presets and its own field, and the mode decides which value travels.
 */
const TARGET_MODES = ['free', 'distance', 'time'] as const;
type TargetMode = (typeof TARGET_MODES)[number];

/** Kilometres. One-tap targets, so the common cases never need the keyboard. */
const DISTANCE_PRESETS = ['3', '5', '10', '15'];

/** Minutes. The same idea, for sessions measured by the clock instead. */
const TIME_PRESETS = ['20', '30', '45', '60'];

/**
 * `record-setup` — the launchpad.
 *
 * This screen exists to get you out of the door, so it is built around one
 * large Start rather than a form to fill in. Activities are tiles carrying
 * their own week, targets are presets, and the last session sits above the
 * button because "what did I do last time" is the question you ask right
 * before setting off.
 */
export default function NewRecordScreen() {
  const styles = useStyles();

  const router = useRouter();
  const settings = useSettings();
  const types = useCardioTypes();
  const sessions = useCardioSessions();
  /* This week's, matching the Cardio tab — the same question, the same window. */
  const week = useCardioWeek(settings.startOfWeek);

  const [typeId, setTypeId] = useState('');
  const [mode, setMode] = useState<TargetMode>('free');
  const [km, setKm] = useState('');
  const [minutes, setMinutes] = useState('');

  /*
    Select the first activity as soon as there is one.

    **It used to be `useState(types[0]?.id ?? '')`, which never selected
    anything.** `useCardioTypes` is a live query, and `db/live.ts` says plainly
    that the first render of one always returns `[]` — so the initialiser ran
    against an empty list exactly once, froze `typeId` to the empty string, and
    the rows arriving a tick later could not change it. The screen opened with
    no tile lit, Start stayed pressable, and finishing wrote a session whose
    `cardio_type_id` was `''`: a row belonging to no activity, counted by no
    total, visible on no screen. Silent, and it costs you the session.

    Adjusting during render rather than in an effect is deliberate, and is the
    same pattern the Graphs tab uses for its default view — React re-renders
    with the new value before anything is painted, so no frame is drawn in the
    wrong state. It also repairs itself: archive the selected activity and the
    selection falls back to the first one still on the list.
  */
  const known = types.some((type) => type.id === typeId);
  if (!known && types.length > 0) setTypeId(types[0].id);

  const last = sessions.find((session) => session.cardioTypeId === typeId);
  const lastPace = last ? paceSecondsPerKm(last.durationSeconds, last.distanceM) : null;

  /*
    Only the active mode's value is read, so switching cannot leak the other.

    A target of zero is not a target. Both progress bars downstream divide by
    the figure they are given, and `0 / 0` is `NaN` while `5 / 0` is
    `Infinity` — a bar that renders empty forever or full from the first
    metre, with no error either way. Refusing it here means neither screen
    below has to know about it.
  */
  const positive = (value: number | null) => (value !== null && value > 0 ? value : null);
  const targetKm = mode === 'distance' ? positive(parseNumber(km)) : null;
  const targetMinutes = mode === 'time' ? positive(parseNumber(minutes)) : null;

  const canStart = typeId !== '';

  const start = () => {
    if (!canStart) return;
    router.push({
      pathname: '/today/record/live',
      /*
        Targets travel as route params rather than being written to the store:
        nothing is persisted until the session is finished and saved. Seconds,
        not minutes — the column is `target_duration_seconds`, and converting
        at the boundary keeps the rest of the app on one unit. See trap 2.
      */
      params: {
        typeId,
        distance: targetKm === null ? '' : String(targetKm),
        duration: targetMinutes === null ? '' : String(Math.round(targetMinutes * 60)),
      },
    });
  };

  return (
    <Screen>
      <ScreenHeader variant="modal" subtitle="Cardio" title="Start a session" />

      {/* -------------------------------------------------------- activity */}

      <SectionDivider
        label="Activity"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={types.length > 0 ? String(types.length) : undefined}
      />

      {types.length === 0 ? (
        <Card>
          <EmptyState
            icon={<SneakerMoveIcon size={28} color={colors.textFaint} />}
            title="No activities yet"
            hint="A session has to be a session of something. Add the kind you actually do — a run, a ride, a swim — and it will be waiting here."
          />
        </Card>
      ) : null}

      <View style={styles.grid}>
        {types.map((type) => {
          const selected = type.id === typeId;
          /*
            The week, not the month.

            The tile used to print "3 this month", which is the slowest-moving
            number available and says nothing about what to do today. What
            decides which tile you press is what you have been neglecting, and
            that is a weekly question — the same one the Cardio tab's rings
            ask, so the two screens agree rather than each having a view.
          */
          const doneM = week.byType[type.id] ?? 0;
          const goalM = type.weeklyDistanceGoalM;

          return (
            <Pressable
              key={type.id}
              style={[styles.tile, selected && styles.tileOn]}
              onPress={() => setTypeId(type.id)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${type.name}, ${formatKm(doneM, 1)} this week`}
            >
              <Text
                style={[styles.tileName, selected && styles.tileNameOn]}
                numberOfLines={1}
              >
                {type.name}
              </Text>
              <Text style={styles.tileSub} numberOfLines={1}>
                {doneM > 0 ? `${formatKm(doneM, 1)} this week` : 'Nothing this week'}
              </Text>

              {/* Only where there is a goal to be a proportion of. */}
              {goalM ? (
                <View style={styles.tileGoal}>
                  <ProgressBar progress={doneM / goalM} height={3} />
                  <Text style={styles.tileGoalLabel}>
                    {Math.round((doneM / goalM) * 100)}% of weekly goal
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}

        <Pressable
          style={styles.tileAdd}
          onPress={() => router.push('/cardio/type/new')}
          accessibilityRole="button"
        >
          <PlusIcon size={14} color={colors.textMuted} />
          <Text style={styles.tileAddLabel}>New activity</Text>
        </Pressable>
      </View>

      {/* ---------------------------------------------------------- target */}

      <SectionDivider
        label="Target"
        icon={<FlagIcon size={13} color={colors.textSecondary} />}
        caption="Something to measure the session against, or nothing at all."
      />

      <View style={styles.section}>
        <Segmented options={TARGET_MODES} value={mode} onChange={setMode} full />

        {mode === 'distance' ? (
          <>
            <ChipRow>
              {DISTANCE_PRESETS.map((preset) => (
                <Chip
                  key={preset}
                  label={`${preset} km`}
                  selected={km === preset}
                  onPress={() => setKm(preset)}
                />
              ))}
            </ChipRow>
            <Field
              label="Or a distance"
              suffix="km"
              keyboardType="decimal-pad"
              value={km}
              onChangeText={setKm}
              placeholder="5.0"
            />
          </>
        ) : null}

        {mode === 'time' ? (
          <>
            <ChipRow>
              {TIME_PRESETS.map((preset) => (
                <Chip
                  key={preset}
                  label={`${preset} min`}
                  selected={minutes === preset}
                  onPress={() => setMinutes(preset)}
                />
              ))}
            </ChipRow>
            <Field
              label="Or a time"
              suffix="min"
              keyboardType="decimal-pad"
              value={minutes}
              onChangeText={setMinutes}
              placeholder="30"
            />
          </>
        ) : null}

        {mode === 'free' ? (
          <Text style={styles.freeNote}>
            No target. The session still records time, distance, pace and route
            — there is simply nothing to fall short of.
          </Text>
        ) : null}
      </View>

      {/* ------------------------------------------------------- last time */}

      {last ? (
        <>
          <SectionDivider
            label="Last time"
            icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
          />
          <Card>
            <View style={styles.last}>
              <View style={styles.lastMain}>
                <Text style={styles.lastValue}>
                  {formatKm(last.distanceM)} · {formatDuration(last.durationSeconds)}
                </Text>
                <Text style={styles.lastPace}>{formatPace(lastPace, ' /km')}</Text>
              </View>
              {/* A raw `2026-09-21` makes you do the subtraction yourself. */}
              <Text style={styles.lastDate}>{relativeDay(last.sessionDate)}</Text>
            </View>
          </Card>
        </>
      ) : null}

      {/* ----------------------------------------------------------- start */}

      <Pressable
        style={[styles.start, !canStart && styles.startOff]}
        onPress={start}
        disabled={!canStart}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canStart }}
      >
        <PlayIcon
          size={20}
          color={canStart ? colors.onAccent : colors.textFaint}
          weight="fill"
        />
        <Text style={[styles.startLabel, !canStart && styles.startLabelOff]}>Start</Text>
      </Pressable>

      <Text style={styles.hint}>
        {canStart
          ? 'Time records either way. Distance, pace and route need location access.'
          : 'Add an activity first — a session has to be a session of something.'}
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.sm },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  tile: {
    width: '48%',
    flexGrow: 1,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopColor: t.colors.edgeHighlight,
    boxShadow: innerEdge(t.colors),
    gap: 4,
  },
  tileOn: { backgroundColor: t.colors.accentMuted, borderColor: t.colors.accent + '80' },
  tileName: { fontSize: 15, fontWeight: '500', color: t.colors.textSecondary },
  tileNameOn: { color: t.colors.text },
  tileSub: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  tileGoal: { gap: 4, paddingTop: 4 },
  tileGoalLabel: {
    ...typography.caption,
    fontSize: 11,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  tileAdd: {
    width: '48%',
    flexGrow: 1,
    minHeight: 92,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  tileAddLabel: { ...typography.label, color: t.colors.textMuted },

  freeNote: {
    ...typography.caption,
    color: t.colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: 2,
  },

  last: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
  },
  lastMain: { flex: 1, gap: 2 },
  lastValue: {
    ...typography.row,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  lastPace: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  lastDate: { ...typography.caption, color: t.colors.textMuted },

  start: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.md,
    paddingVertical: 18,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.accent,
  },
  /*
    Disabled is drawn, not hidden. A Start button that vanishes when there are
    no activities leaves the screen with no ending; one that is visibly
    unavailable, with the reason printed under it, says what to do instead.
  */
  startOff: { backgroundColor: t.colors.inset },
  startLabel: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: t.colors.onAccent,
  },
  startLabelOff: { color: t.colors.textFaint },
  hint: { ...typography.caption, color: t.colors.textFaint, textAlign: 'center' },
}));
