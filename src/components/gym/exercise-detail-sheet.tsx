import { Alert, Linking, Pressable, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  ArrowSquareOutIcon, CaretRightIcon, ChartBarIcon, ClockCounterClockwiseIcon,
  FireIcon, ImagesIcon, LinkSimpleIcon, PencilSimpleIcon, PushPinIcon,
  ReadCvLogoIcon, TrashIcon,
} from 'phosphor-react-native';

import { Card } from '../layout/card';
import { DetailHero } from '../layout/detail-hero';
import { EmptyState } from '../ui/empty-state';
import { MediaManager } from './media-manager';
import { toPoints } from './to-points';
import { SectionDivider } from '../layout/section-divider';
import { SetBarChart, type SessionBars } from '../charts/set-bar-chart';
import { SheetFrame } from '../layout/sheet-frame';
import { StatRow, StatTile } from '../layout/stat-tile';
import {
  bestSet, countSets, formatDayLabel, formatKg, formatRest, groupSets, loadKg, plural, round1,
} from '@/lib';
import { useWeightResolver } from '@/features/body';
import { colors, makeStyles, typography } from '@/theme';
import type { DraftMedia, Exercise, ExerciseHistoryEntry, MeasurementKind } from '@/types';

interface Props {
  visible: boolean;
  /** Render as a whole screen instead of a window. See `SheetFrame`. */
  inline?: boolean;
  exercise: Exercise | null;
  /** The muscle group's name, for the header line under the title. */
  groupName: string;
  /** The measurement option's name, e.g. "kg" or "Bodyweight + kg". */
  measurementName: string;
  /** Which arithmetic that option follows — see `measurementBasis`. */
  basis: MeasurementKind;
  media: DraftMedia[];
  history: ExerciseHistoryEntry[];
  /** The rest in force for this exercise, in seconds. */
  restSeconds: number;
  onClose: () => void;
  onEdit: () => void;
  /** Whether this exercise is a favourite. Omit with `onTogglePin` to hide it. */
  pinned?: boolean;
  onTogglePin?: () => void;
  /** Archives it. Omit to render no destructive control. */
  onDelete?: () => void;
  onAddMedia: (kind: 'image' | 'video', uri: string) => void;
  onRemoveMedia: (id: string) => void;
  onOpenSession: (date: string) => void;
}

/**
 * Everything about one exercise: what it is, how it has gone, and how to do it.
 *
 * **Every number here is derived, never stored.** Times done, best set and
 * average reps are aggregates over the sets. A stored "best weight" column
 * would go stale the first time an old set was corrected, and nothing would
 * report it.
 *
 * Sections are split by the same rules the Gym settings screen uses, so a
 * screen you reach *from* settings reads as part of it rather than as a
 * differently-designed page that happens to open next.
 *
 * Badges are gold rather than purple. Purple means "active"; gold means
 * "achieved" — keeping the two apart is what stops one accent colour carrying
 * four different meanings.
 */
export function ExerciseDetailSheet({
  visible, inline, exercise, groupName, measurementName, basis, media, history,
  restSeconds, onClose, onEdit, pinned, onTogglePin, onDelete,
  onAddMedia, onRemoveMedia, onOpenSession,
}: Props) {
  const styles = useStyles();
  /* Above the guard: a hook cannot be called after an early return. */
  const weightOnDate = useWeightResolver();

  if (!exercise) return null;

  /*
    Loads, resolved per session date.

    **The stored number is not the number lifted.** A pull-up stores zero, so
    every figure below — the best set, the chart's bars, the history rows —
    read as nothing for exactly the exercises the body weight log exists for:
    a whole chart of zero-height bars under "0 kg best". A weighted dip stores
    only the belt and understated by your entire body.

    Resolved against the weight in force on each session's **own** date, so a
    chart of last year does not redraw itself every time you step on the
    scales. See `loadKg` and `weightOn`.
  */
  const loadsOn = (entry: ExerciseHistoryEntry) => {
    const bodyweight = weightOnDate(entry.date);
    return entry.sets.map((set) => ({
      ...set,
      weightKg: round1(loadKg(set, basis, bodyweight)),
    }));
  };

  const allParts = history.flatMap(loadsOn);
  /*
    The best set by `bestSet` — most reps for bodyweight work, otherwise the
    heaviest load — the rule the set logger's "Best ever" and the Gym tab's
    flame follow, so the badge in the history below sits on the session they
    name. It used to be the heaviest load alone, which for pull-ups is
    whichever day you weighed most.
  */
  const best = bestSet(
    history.flatMap((entry) =>
      loadsOn(entry).map((set) => ({ ...set, loadKg: set.weightKg, date: entry.date }))),
    basis,
  );
  const bestTile = basis === 'bodyweight'
    ? { value: best ? String(best.reps) : '—', label: 'reps best' }
    : { value: best && best.loadKg > 0 ? String(best.loadKg) : '—', label: 'kg best' };
  /* Nothing to celebrate when every set of a weighted exercise was at zero. */
  const markedBest = best !== null && (basis === 'bodyweight' || best.loadKg > 0) ? best : null;
  /*
    Reps per *set*, not per row.

    A set dropped from 8 reps into 4 is a twelve-rep set; averaging the rows
    scores it as six and quietly reports the drop set as the lightest work in
    the history, which is the opposite of what it was.
  */
  const setCount = history.reduce((count, entry) => count + countSets(entry.sets), 0);
  const avgReps = setCount > 0
    ? allParts.reduce((sum, set) => sum + set.reps, 0) / setCount
    : 0;

  // Oldest first, so the chart reads left to right as progress over time.
  // Grouped, because the chart draws one bar per *set* — a dropped set is one
  // bar in bands, not two bars pretending to be two sets.
  const sessions: SessionBars[] = [...history].reverse().map((entry) => ({
    date: entry.date,
    sets: groupSets(loadsOn(entry)).map((set) =>
      set.map((part) => ({
        reps: part.reps,
        weightKg: part.weightKg,
        // The gold bar is the set the badge below names — one decision, here.
        best: markedBest !== null && part.id === markedBest.id,
      }))),
  }));

  return (
    <SheetFrame
      visible={visible}
      inline={inline}
      /*
        The group, not the word "Exercise".

        A header says what kind of screen this is, and "Exercise" over the
        group name was saying it twice — the hero underneath already names
        the exercise. One line naming where in the library you are is the
        useful half.
      */
      title={`${groupName} group`}
      onClose={onClose}
      /*
        Three verbs, not one.

        This was a single labelled Edit button, which made the two things
        you most often want to do to an exercise you are reading —
        favourite it, and get rid of it — trips to another screen. They are
        icons rather than words because three labels do not fit opposite a
        back caret, and because pin and bin are the two icons nobody has to
        be taught.
      */
      action={
        <View style={styles.headActions}>
          {onTogglePin ? (
            <Pressable
              onPress={onTogglePin}
              style={styles.headIcon}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityState={{ selected: pinned }}
              accessibilityLabel={pinned ? `Unpin ${exercise.name}` : `Pin ${exercise.name}`}
            >
              <PushPinIcon
                size={16}
                color={pinned ? colors.gold : colors.textSecondary}
                weight={pinned ? 'fill' : 'regular'}
              />
            </Pressable>
          ) : null}

          <Pressable
            onPress={onEdit}
            style={[styles.headIcon, styles.headIconAccent]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${exercise.name}`}
          >
            <PencilSimpleIcon size={16} color={colors.accent} />
          </Pressable>

          {onDelete ? (
            <Pressable
              onPress={onDelete}
              style={styles.headIcon}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Archive ${exercise.name}`}
            >
              <TrashIcon size={16} color={colors.warm} />
            </Pressable>
          ) : null}
        </View>
      }
    >
      {/*
        Name, then group and equipment. Equipment earns the meta line because
        it is what decides whether you can do this exercise right now — the
        machine is taken, or the belt is in the car.
      */}
      <DetailHero
        align="center"
        name={exercise.name}
        meta={`${groupName} · ${exercise.equipment ?? 'No equipment set'}`}
        badge={
          <View style={styles.kindPill}>
            <Text style={styles.kindText}>{measurementName}</Text>
          </View>
        }
      />

      {/*
        Units live in the labels, not the values. Four tiles across a phone is
        about 80pt each, and "77.5 kg" at the tile's type size does not fit in
        that — "77.5" under "kg best" says the same thing and never truncates.
      */}
      {/*
        A rule before the numbers, so the name is not immediately followed by
        four figures it has no visible relationship to.
      */}
      <SectionDivider
        label="At a glance"
        icon={<FireIcon size={13} color={colors.gold} weight="fill" />}
      />

      <StatRow>
        <StatTile value={String(history.length)} label={`${plural(history.length, 'time')} done`} />
        <StatTile value={bestTile.value} label={bestTile.label} accent />
        <StatTile value={setCount > 0 ? avgReps.toFixed(1) : '—'} label="avg reps" />
        <StatTile value={formatRest(restSeconds)} label="rest" />
      </StatRow>

      {/* ----------------------------------------------------------- chart */}

      <SectionDivider
        label="Every set"
        icon={<ChartBarIcon size={13} color={colors.textSecondary} />}
        value={setCount > 0 ? String(setCount) : undefined}
      />

      <Card>
        {sessions.length === 0 ? (
          <EmptyState
            icon={<ChartBarIcon size={28} color={colors.textFaint} />}
            title="Nothing logged yet"
            hint="Log this exercise from the Today tab and every set appears here."
          />
        ) : (
          <View style={styles.chartWrap}>
            <SetBarChart sessions={sessions} onSelectDay={onOpenSession} />
          </View>
        )}
      </Card>

      {/* ------------------------------------------------------ how to do it */}

      <SectionDivider
        label="How to do it"
        icon={<ReadCvLogoIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        {exercise.description ? (
          /*
            One point per line, because that is how the cues were written.

            It was rendered as a paragraph, so four separate instructions —
            each typed on its own line — arrived as a wall of prose you have
            to parse mid-set. Splitting on the newlines the user already
            pressed needs no new syntax and no editor: write a line, get a
            point.
          */
          <View style={styles.points}>
            {toPoints(exercise.description).map((point, index) => (
              <View key={`${index}-${point}`} style={styles.point}>
                <View style={styles.pointDot} />
                <Text style={styles.pointText}>{point}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.descriptionEmpty}>
            No cues written yet. Tap the pencil above and add what you keep
            forgetting between sessions — where the bar sits, how far to
            descend, what the last rep should feel like.
          </Text>
        )}

        {/*
          Cues derived from how the exercise is measured, not invented prose.
          They are the mistakes that specific measurement kind invites, so they
          are worth saying even when a description exists.
        */}
        <View style={styles.cues}>
          {cuesFor(basis).map((cue) => (
            <View key={cue} style={styles.cue}>
              <View style={styles.cueDot} />
              <Text style={styles.cueText}>{cue}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* ----------------------------------------------------------- media */}

      <SectionDivider
        label="Photos & videos"
        icon={<ImagesIcon size={13} color={colors.textSecondary} />}
        value={media.length > 0 ? String(media.length) : undefined}
      />

      <Card>
        <MediaManager media={media} onAdd={onAddMedia} onRemove={onRemoveMedia} />
      </Card>

      {/* ----------------------------------------------------------- links */}

      <SectionDivider
        label="Links"
        icon={<LinkSimpleIcon size={13} color={colors.textSecondary} />}
        value={exercise.links.length > 0 ? String(exercise.links.length) : undefined}
      />

      <Card>
        {exercise.links.length === 0 ? (
          <EmptyState
            icon={<LinkSimpleIcon size={26} color={colors.textFaint} />}
            title="No links yet"
            hint="Add a demo video or a form check when you edit this exercise."
          />
        ) : (
          <View style={styles.links}>
            {exercise.links.map((link) => (
              <Pressable
                key={link}
                style={styles.link}
                onPress={() => openLink(link)}
                accessibilityRole="link"
                accessibilityLabel={`Open ${link}`}
              >
                <LinkSimpleIcon size={15} color={colors.accent} />
                <Text style={styles.linkText} numberOfLines={1}>{link}</Text>
                <ArrowSquareOutIcon size={14} color={colors.textFaint} />
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      {/* --------------------------------------------------------- history */}

      <SectionDivider
        label="History"
        icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
        value={history.length > 0 ? String(history.length) : undefined}
      />

      {history.length === 0 ? (
        <Card>
          <EmptyState
            title="No sessions yet"
            hint="Every day you log this exercise gets a row here."
          />
        </Card>
      ) : (
        history.map((entry, index) => (
          <Animated.View key={entry.date} entering={FadeIn.delay(index * 40).duration(220)}>
            <HistoryRow
              entry={entry}
              isBest={markedBest !== null && entry.date === markedBest.date}
              restSeconds={restSeconds}
              onPress={() => onOpenSession(entry.date)}
            />
          </Animated.View>
        ))
      )}

      <Text style={styles.note}>
        Tap any day to see that session set by set. The flame marks the heaviest
        you have ever gone on this exercise.
      </Text>

    </SheetFrame>
  );
}

/** One past day. The whole row opens it — see the note on the detail sheet. */
function HistoryRow({
  entry, isBest, restSeconds, onPress,
}: {
  entry: ExerciseHistoryEntry;
  isBest: boolean;
  restSeconds: number;
  onPress: () => void;
}) {
  const styles = useStyles();

  /*
    Sets separated by `·`, drops within a set joined by `+`, so `8+4 · 10 · 10`
    is three sets with the first one dropped. The flat join said `8 · 4 · 10 ·
    10` and read as four.
  */
  const sets = groupSets(entry.sets);
  const reps = sets.map((set) => set.map((part) => part.reps).join('+')).join(' · ');
  const totalReps = entry.sets.reduce((sum, set) => sum + set.reps, 0);

  return (
    <Card>
      <Pressable
        style={styles.historyRow}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${formatDayLabel(entry.date)}, ${sets.length} ${plural(sets.length, 'set')}`}
      >
        <View style={styles.historyText}>
          <View style={styles.historyHead}>
            <Text style={styles.historyDate}>{formatDayLabel(entry.date)}</Text>
            {isBest ? (
              <View style={styles.bestBadge}>
                <FireIcon size={10} color={colors.gold} weight="fill" />
                <Text style={styles.bestText}>Best</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.historySets} numberOfLines={1}>
            {sets.length} {plural(sets.length, 'set')} · {reps} · {totalReps} {plural(totalReps, 'rep')}
          </Text>
          <Text style={styles.historyRest}>{formatRest(restSeconds)} rest</Text>
        </View>

        <View style={styles.historyRight}>
          <Text style={[styles.historyWeight, isBest && styles.historyWeightBest]}>
            {entry.topSetKg > 0 ? formatKg(entry.topSetKg) : 'bodyweight'}
          </Text>
          <CaretRightIcon size={14} color={colors.textFaint} />
        </View>
      </Pressable>
    </Card>
  );
}

/**
 * Cues that follow from how the exercise is measured.
 *
 * Not generic filler: each one is the mistake that specific measurement kind
 * invites. Logging a weighted dip as total bodyweight, or forgetting that a
 * bodyweight movement's progression is reps rather than load, is exactly what
 * makes a volume chart quietly wrong later.
 */
function cuesFor(kind: MeasurementKind): string[] {
  if (kind === 'bodyweight') {
    return [
      'Progress here is reps, not load — add a rep before you add anything else.',
      'Log the same range of motion every time, or the count stops comparing.',
    ];
  }
  if (kind === 'bodyweight_plus') {
    return [
      'Log only the added load, never your bodyweight — the chart assumes the extra.',
      'Zero is a valid entry: it means a clean set with no belt.',
    ];
  }
  return [
    'Log the weight on the bar including the bar itself.',
    'Keep the last rep one you could have repeated, unless the day is a test.',
  ];
}

/** Links are typed without a scheme far more often than with one. */
function normaliseUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/**
 * Opens one of the exercise's links, and says so when it cannot.
 *
 * `Linking.openURL` rejects when nothing on the phone will handle the URL,
 * and the call sat in an `onPress` with nothing catching it — so a link
 * typed with a stray character did nothing at all, silently, with the row
 * still looking like a button that works.
 */
function openLink(link: string): void {
  Linking.openURL(normaliseUrl(link)).catch(() => {
    Alert.alert('Could not open that link', link);
  });
}

const useStyles = makeStyles((t) => ({
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  headIconAccent: { backgroundColor: t.colors.accentMuted, borderColor: t.colors.accent + '55' },
  kindPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
  },
  kindText: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },

  chartWrap: { paddingVertical: t.spacing.lg },

  points: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.md, gap: t.spacing.sm },
  point: { flexDirection: 'row', gap: t.spacing.md },
  pointDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 8,
    backgroundColor: t.colors.accent,
  },
  pointText: { flex: 1, ...typography.row, color: t.colors.text, lineHeight: 21 },
  description: {
    ...typography.row,
    color: t.colors.textSecondary,
    lineHeight: 21,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
  },
  descriptionEmpty: {
    ...typography.caption,
    color: t.colors.textFaint,
    lineHeight: 18,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
  },
  cues: { gap: 7, padding: t.spacing.lg },
  cue: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  cueDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.accent,
    marginTop: 7,
  },
  cueText: { flex: 1, ...typography.caption, fontSize: 12, color: t.colors.textMuted, lineHeight: 17 },

  links: { padding: t.spacing.md, gap: 5 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  linkText: { flex: 1, ...typography.caption, fontSize: 12, color: t.colors.accent },

  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
  },
  historyText: { flex: 1, gap: 2 },
  historyHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  historyDate: { ...typography.row, fontWeight: '500', color: t.colors.text },
  bestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.goldMuted,
  },
  bestText: { ...typography.caption, fontSize: 12, fontWeight: '700', color: t.colors.gold },
  historySets: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  historyRest: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  historyRight: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  historyWeight: {
    ...typography.row,
    fontWeight: '700',
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  historyWeightBest: { color: t.colors.gold },

  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },
}));
