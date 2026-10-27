import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import {
  ArrowUUpRightIcon, BarbellIcon, CaretRightIcon, CheckCircleIcon,
  ClockCounterClockwiseIcon, FireIcon, ImagesIcon, LinkSimpleIcon, NoteIcon,
  PersonSimpleIcon, PlusIcon, TimerIcon,
} from 'phosphor-react-native';

import {
  AddButton, Card, Celebration, EmptyState, MediaManager, RestTimerRing, Screen,
  ScreenHeader, SectionDivider,
} from '@/components';
import { ExerciseLinks } from '@/components/gym/exercise-links';
import { MarkPanel, measure } from '@/components/gym/mark-panel';
import { MuscleMap } from '@/components/gym/muscle-map';
import { SetCard } from '@/components/gym/set-card';
import { useWeightResolver } from '@/features/body';
import {
  mediaSource, toWorkoutSets, useExercise, useExerciseHistory, useExerciseMedia, useGymActions,
  useMeasurementBasis, useMuscleGroups, useWorkoutEntry,
} from '@/features/gym';
import { useSettings, useUpdateSettings } from '@/features/settings';
import {
  bestSet, countSets, formatRest, isWeightRecord, loadKg, parseNumber, plural, relativeDay,
  round1, splitMusclePictures, todayKey, withNewPart, withNewSet, withoutPart, withoutSet, withPartValue, withRepeat,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { DraftPart, WorkoutSet } from '@/types';

/**
 * `set-logger` — the screen you are holding between sets.
 *
 * It answers three questions in the order they are actually asked: *what am I
 * chasing*, *what did I just do*, and *when do I go again*. Below them, the
 * exercise's pictures, the muscles it works and its links — what you glance
 * at between sets to check the movement. The written how-to, every set and
 * the history are one tap away on the exercise page.
 *
 * **The set list used to be a spreadsheet.** Three unlabelled cells in a row
 * under a `# / Reps / Weight` header, all the same size, no indication which
 * one to touch first or what a finished row looked like. It read as a table to
 * be filled in rather than as an action to be taken, and a table is the wrong
 * shape for a thing you operate one-handed with chalk on your fingers.
 *
 * Now each set is its own card with two large boxes, each carrying its own
 * label *inside* it. The distance between the word "Reps" and the box you type
 * reps into is zero, which is the whole fix.
 */
export default function SetLoggerScreen() {
  const styles = useStyles();

  const router = useRouter();
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const exercise = useExercise(exerciseId);
  const entry = useWorkoutEntry(exerciseId);
  const history = useExerciseHistory(exerciseId);
  const media = useExerciseMedia(exerciseId);
  const groups = useMuscleGroups();
  const basis = useMeasurementBasis(exercise?.measurementKind);
  const { setWorkoutSets, setWorkoutNote, toggleWorkoutDone } = useGymActions();
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const weightOnDate = useWeightResolver();

  // A PR fires once per weight, so holding down a digit does not retrigger it.
  const celebrated = useRef<Set<number>>(new Set());
  const [record, setRecord] = useState<number | null>(null);

  if (!exercise || !entry || !exerciseId) {
    return (
      <Screen>
        <ScreenHeader variant="page" title="Exercise" subtitle="Gym" />
        <Text style={styles.missing}>This exercise is not in today&apos;s workout.</Text>
      </Screen>
    );
  }

  /*
    Resolved through the option list rather than compared to a basis string.

    That comparison held only while the three built-in ids happened to equal
    the three bases; a custom option named "Weighted vest" filed under
    `bodyweight_plus` would have failed it and asked for total load instead of
    added load.
  */
  const bodyweight = basis === 'bodyweight';
  const added = basis === 'bodyweight_plus';
  const sets = entry.sets;

  /*
    Every set scored by what it actually lifted — body weight on that set's own
    day — and ranked by `bestSet`, the rule the Gym tab's flame and the
    exercise sheet's badge use too. "Best ever" here and the best on the
    library card name the same session.
  */
  const ranked = (rows: readonly WorkoutSet[], date: string) => {
    const bodyweightKg = weightOnDate(date);
    return rows.map((set) => ({ ...set, loadKg: round1(loadKg(set, basis, bodyweightKg)) }));
  };
  const historyRanked = history.flatMap((session) => ranked(session.sets, session.date));
  const allTime = bestSet(historyRanked, basis);
  const lastSession = history.length > 0 ? history[0] : null;
  const lastBest = lastSession ? bestSet(ranked(lastSession.sets, lastSession.date), basis) : null;
  /* Sets, not rows — the same rule as `doneCount` below. */
  const lastSetCount = lastSession ? countSets(lastSession.sets) : 0;

  const loggedToday = toWorkoutSets(entry);
  /** At least one set with real numbers in it — see the Done button below. */
  const anySetLogged = loggedToday.length > 0;
  const todayTop = bestSet(ranked(loggedToday, todayKey()), basis);
  /* Sets, not rows: a set dropped into a second weight is still one set. */
  const doneCount = countSets(loggedToday);

  const group = groups.find((item) => item.id === exercise.muscleGroupId);
  const thumb = media.find((item) => item.kind === 'image');
  /* The movement first, the muscles after — see `splitMusclePictures`. */
  const { movement, muscles } = splitMusclePictures(media);
  const knowsMuscles = exercise.primaryMuscles.length + exercise.secondaryMuscles.length > 0;

  /*
    What a set is, and how it changes, lives in `lib/draft-sets` — tested
    there. This screen only says which change the tap asked for.
  */
  const update = (index: number, partIndex: number, key: keyof DraftPart, text: string) => {
    setWorkoutSets(exerciseId, withPartValue(sets, index, partIndex, key, text));

    if (key !== 'weightKg') return;
    const weight = parseNumber(text);
    if (weight === null) return;
    /*
      A record when the load beats every set before it — on a weighted dip the
      belt plus your body, not the belt alone — the measure "Best ever" ranks by.
    */
    const load = round1(loadKg({ reps: 0, weightKg: weight }, basis, weightOnDate(todayKey())));
    const previous = historyRanked.map((set) => ({ weightKg: set.loadKg }));
    if (!celebrated.current.has(weight) && isWeightRecord(load, previous)) {
      celebrated.current.add(weight);
      setRecord(weight);
    }
  };

  /*
    Adding a set does not start the rest timer: rest begins when the bar is
    racked, not when a number is typed.
  */
  const addSet = () => setWorkoutSets(exerciseId, withNewSet(sets));
  const removeSet = (index: number) => setWorkoutSets(exerciseId, withoutSet(sets, index));
  /* A drop belongs to the set it was dropped from — see `withNewPart`. */
  const addPart = (index: number) => setWorkoutSets(exerciseId, withNewPart(sets, index));
  const removePart = (index: number, partIndex: number) =>
    setWorkoutSets(exerciseId, withoutPart(sets, index, partIndex));

  /*
    What to offer for the next set: the top set of the last session, or — once
    something is logged today — the last thing actually done, because by then
    that is the better guess at what comes next.
  */
  const suggestion = loggedToday.length > 0
    ? loggedToday[loggedToday.length - 1]
    : lastBest;

  /** Fills a set's first part from the suggestion, so a repeat is one tap. */
  const repeatInto = (index: number) => {
    if (suggestion) setWorkoutSets(exerciseId, withRepeat(sets, index, suggestion, bodyweight));
  };

  return (
    <Screen>
      {/*
        One title, not two.

        The header said "Logging sets" over "Today's workout", centred, and
        four points below it a left-aligned 27pt exercise name said what the
        page was actually about. Two headings that size, in two alignments,
        that close together read as a layout mistake — and the one carrying the
        information was the one the header was supposed to be. The exercise is
        the title now; what the screen is for is legible from the sections.
      */}
      <ScreenHeader
        variant="page"
        title={exercise.name}
        subtitle={[group?.name, exercise.equipment ?? 'No equipment']
          .filter(Boolean)
          .join(' · ')}
      />

      {/*
        Section one: the two numbers the set is measured against.

        All-time sits in gold and last session in the neutral tint, keeping the
        app's rule that gold means an achievement and nothing else does.
      */}
      <SectionDivider
        label="Marks to beat"
        icon={<FireIcon size={13} color={colors.gold} weight="fill" />}
        value={todayTop ? `today ${measure(todayTop, basis)}` : undefined}
        caption="What this exercise has done before, so you know what beats it."
      />

      <View style={styles.marks}>
        <MarkPanel
          tone="gold"
          icon={<FireIcon size={13} color={colors.gold} weight="fill" />}
          label="Best ever"
          set={allTime}
          basis={basis}
          detail={allTime ? `${allTime.reps} ${plural(allTime.reps, 'rep')}` : 'nothing logged yet'}
        />
        <MarkPanel
          tone="plain"
          icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
          label="Last time"
          set={lastBest}
          basis={basis}
          detail={
            lastSession
              ? `${lastSetCount} ${plural(lastSetCount, 'set')} · ${relativeDay(lastSession.date)}`
              : 'no previous session'
          }
        />
      </View>

      {/*
        Section two: the work itself.

        The count in the rule is the point of the screen — it is the one number
        that changes while you are standing there.
      */}
      <SectionDivider
        label="Sets"
        icon={<BarbellIcon size={13} color={colors.accent} />}
        value={sets.length > 0 ? `${doneCount}/${sets.length} logged` : undefined}
        caption="Add a set, then type the reps and the weight you lifted for it."
      />

      {sets.length === 0 ? (
        <Card>
          <View style={styles.empty}>
            <View style={styles.emptyBadge}>
              <PlusIcon size={17} color={colors.accent} />
            </View>
            <Text style={styles.emptyTitle}>No sets logged yet</Text>
            <Text style={styles.emptyBody}>
              Do the set first, then add it here and type what it actually was —
              the reps you got and the weight on the bar.
            </Text>
          </View>
        </Card>
      ) : (
        sets.map((set, index) => (
          <SetCard
            key={index}
            index={index}
            set={set}
            bodyweight={bodyweight}
            added={added}
            suggestion={index === sets.length - 1 ? suggestion : null}
            onChange={(partIndex, key, text) => update(index, partIndex, key, text)}
            onAddPart={() => addPart(index)}
            onRemovePart={(partIndex) => removePart(index, partIndex)}
            onRepeat={() => repeatInto(index)}
            onRemove={() => removeSet(index)}
          />
        ))
      )}

      <AddButton label={`Add set ${sets.length + 1}`} onPress={addSet} />

      {/*
        Directly under the sets, and dead until one of them is real.

        It sat at the very bottom of the page, past the rest timer, the note
        and the details row — four sections away from the thing it is about.
        And it was pressable with nothing logged, which let an exercise be
        marked done while holding no sets at all: a session that looks
        complete and says nothing about what you lifted.
      */}
      <Pressable
        style={[
          styles.done,
          entry.done && styles.doneOn,
          !anySetLogged && !entry.done && styles.doneOff,
        ]}
        onPress={!anySetLogged && !entry.done ? undefined : () => toggleWorkoutDone(exerciseId)}
        accessibilityRole="button"
        accessibilityState={{ checked: entry.done, disabled: !anySetLogged && !entry.done }}
        accessibilityLabel={
          entry.done ? `Mark ${exercise.name} not done` : `Mark ${exercise.name} done`
        }
      >
        {entry.done ? (
          <ArrowUUpRightIcon size={17} color={colors.textSecondary} />
        ) : (
          <CheckCircleIcon
            size={19}
            color={anySetLogged ? colors.onAccent : colors.textFaint}
            weight="fill"
          />
        )}
        <Text
          style={[
            styles.doneLabel,
            entry.done && styles.doneLabelOn,
            !anySetLogged && !entry.done && styles.doneLabelOff,
          ]}
        >
          {entry.done
            ? 'Mark as not done'
            : anySetLogged
              ? 'Done with this exercise'
              : 'Log a set first'}
        </Text>
      </Pressable>



      {/* Section three: when to go again. */}
      <SectionDivider
        label="Rest timer"
        icon={<TimerIcon size={13} color={colors.accent} />}
        value={formatRest(settings.restTimerSeconds)}
        caption="Starts when you press play — racking the bar, not typing the number."
      />

      <Card>
        <RestTimerRing
          defaultSeconds={settings.restTimerSeconds}
          onChangeDefault={(seconds) => updateSettings({ restTimerSeconds: seconds })}
        />
      </Card>

      {/* Section four: the sentence that will be worth reading next week. */}
      <SectionDivider
        label="Today's note"
        icon={<NoteIcon size={13} color={colors.textSecondary} />}
        caption="One line for the version of you that trains this again."
      />

      <Card>
        <TextInput
          style={styles.note}
          value={entry.note}
          onChangeText={(text) => setWorkoutNote(exerciseId, text)}
          placeholder="Felt strong — try +2.5 kg next session"
          placeholderTextColor={colors.textFaint}
          multiline
        />
      </Card>

      {/*
        Section five: the exercise itself — its pictures, the muscles it works,
        and its links — where the written description used to be. Between sets
        you check the movement by looking at it, not by reading about it; the
        description is on the exercise page, under "How to do it".

        Shown, not managed: no remove buttons and no slots to add more. That
        is the exercise page's job, one tap below.
      */}
      <SectionDivider
        label="Photos & videos"
        icon={<ImagesIcon size={13} color={colors.textSecondary} />}
        value={movement.length > 0 ? String(movement.length) : undefined}
        caption="Tap one to see it full size."
      />

      <Card>
        {movement.length > 0 ? (
          <MediaManager media={movement} />
        ) : (
          <EmptyState
            icon={<ImagesIcon size={26} color={colors.textFaint} />}
            title="No photos or videos yet"
            hint="Add them on the exercise page — the row at the bottom of this screen."
          />
        )}
      </Card>

      {/*
        The library's picture of each main muscle, when the exercise has one;
        otherwise the front-and-back map, when it knows its muscles; otherwise
        nothing, because an empty section would only say so at length.
      */}
      {muscles.length > 0 || knowsMuscles ? (
        <>
          <SectionDivider
            label="Target muscles"
            icon={<PersonSimpleIcon size={13} color={colors.textSecondary} />}
          />
          <Card>
            {muscles.length > 0 ? (
              <MediaManager media={muscles} />
            ) : (
              <MuscleMap primary={exercise.primaryMuscles} secondary={exercise.secondaryMuscles} />
            )}
          </Card>
        </>
      ) : null}

      <SectionDivider
        label="Links"
        icon={<LinkSimpleIcon size={13} color={colors.textSecondary} />}
        value={exercise.links.length > 0 ? String(exercise.links.length) : undefined}
      />

      <Card>
        <ExerciseLinks
          links={exercise.links}
          emptyHint="Add a demo video or a form check on the exercise page."
        />
      </Card>

      {/*
        Section six: the way out.

        A row rather than a link, because it is carrying an image and a
        description of what is on the other side — "details" alone does not say
        whether that is worth losing your place for.

        **It pushes this tab's own copy of the exercise page.** It used to
        push `/gym/exercise/:id`, which lives in the *Gym* tab's stack — so
        from here it switched tabs, and Back popped within Gym and left you on
        the Gym index rather than on the sets you were logging.

        The fix for that was a window, and the window was wrong in a different
        way: it put the header lower down and read as a different screen from
        the one the Gym tab shows, for the same exercise. Today has its own
        route now, rendering the same `ExerciseDetailPage`, so it is the same
        page and Back still comes back here.
      */}
      <SectionDivider
        label="Exercise"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        caption="How to do it, every set and the history — the sets here are kept."
      />

      <Card>
        <Pressable
          style={styles.detailRow}
          onPress={() => router.push({
            pathname: '/today/exercise/[id]',
            params: { id: exerciseId },
          })}
          accessibilityRole="button"
          accessibilityLabel={`Open ${exercise.name} details`}
        >
          {thumb ? (
            <Image source={mediaSource(thumb.uri)} style={styles.detailThumb} contentFit="cover" />
          ) : (
            <View style={[styles.detailThumb, styles.detailThumbEmpty]}>
              <BarbellIcon size={19} color={colors.textFaint} />
            </View>
          )}
          <View style={styles.detailText}>
            <Text style={styles.detailTitle}>Open exercise details</Text>
            <Text style={styles.detailSub} numberOfLines={1}>
              {[
                `${history.length} past ${plural(history.length, 'session')}`,
                media.length > 0 ? `${media.length} media` : null,
                exercise.links.length > 0 ? `${exercise.links.length} links` : null,
              ].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <CaretRightIcon size={16} color={colors.textFaint} />
        </Pressable>
      </Card>

      <Text style={styles.hint}>
        Sets save as you type. The timer keeps running if you leave this screen.
      </Text>


      <Celebration
        visible={record !== null}
        title={exercise.name}
        value={`${record} kg`}
        detail={allTime ? `Previous best ${allTime.weightKg} kg` : 'Your first logged set'}
        onDismiss={() => setRecord(null)}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  missing: { ...typography.row, color: t.colors.textMuted, textAlign: 'center', paddingTop: 40 },

  /* marks to beat */
  marks: { flexDirection: 'row', gap: t.spacing.sm },

  /* the empty set list */
  empty: { alignItems: 'center', gap: 7, paddingVertical: t.spacing.xxl, paddingHorizontal: t.spacing.xl },
  emptyBadge: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
  },
  emptyTitle: { ...typography.row, fontWeight: '600', color: t.colors.text },
  emptyBody: {
    ...typography.caption,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 17,
  },

  /* note */
  note: {
    minHeight: 84,
    padding: t.spacing.lg,
    ...typography.row,
    lineHeight: 20,
    color: t.colors.text,
    textAlignVertical: 'top',
  },

  /* the way out */
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
  },
  detailThumb: { width: 46, height: 46, borderRadius: t.radius.xl, backgroundColor: t.colors.inset },
  detailThumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  detailText: { flex: 1, gap: 2 },
  detailTitle: { ...typography.row, fontWeight: '500', color: t.colors.accent },
  detailSub: { ...typography.caption, color: t.colors.textMuted },

  /* Full width and filled: the last thing you do on this screen. */
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.accent,
  },
  /* Undoing is not the same act, so it does not wear the same colour. */
  doneOn: {
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  doneLabel: { ...typography.row, fontWeight: '600', color: t.colors.onAccent },
  doneLabelOn: { color: t.colors.textSecondary },
  /* Present but plainly inert, rather than hidden — it says what to do next. */
  doneOff: { backgroundColor: t.colors.inset, borderWidth: 1, borderColor: t.colors.divider },
  doneLabelOff: { color: t.colors.textFaint },

  hint: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
