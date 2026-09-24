import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Image, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import {
  ArrowBendDownRightIcon, ArrowUUpLeftIcon, ArrowUUpRightIcon, BarbellIcon,
  CaretRightIcon, CheckCircleIcon, CheckIcon, ClockCounterClockwiseIcon, FireIcon,
  NoteIcon, PlusIcon, TimerIcon, TrashIcon, XIcon,
} from 'phosphor-react-native';

import {
  AddButton, Card, Celebration, RestTimerRing, Screen, ScreenHeader, SectionDivider,
} from '@/components';
import {
  emptyDraftSet, emptyPart, toWorkoutSets, useExercise, useExerciseHistory,
  useExerciseMedia, useGymActions, useMeasurementBasis, useMuscleGroups,
  useWorkoutEntry,
} from '@/features/gym';
import { useSettings, useUpdateSettings } from '@/features/settings';
import {
  countSets, formatKg, formatRest, isWeightRecord, parseNumber, relativeDay, unsignedText,
} from '@/lib';
import { colors, makeStyles, motion, typography } from '@/theme';
import type { DraftPart, DraftSet, MeasurementKind, WorkoutSet } from '@/types';

/**
 * `set-logger` — the screen you are holding between sets.
 *
 * It answers three questions in the order they are actually asked: *what am I
 * chasing*, *what did I just do*, and *when do I go again*. Everything else —
 * technique, media, history, charts — is one tap away on the exercise page and
 * does not belong in front of someone mid-set.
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

  const historySets = history.flatMap((session) => session.sets);
  const allTime = bestSet(historySets, basis);
  const lastSession = history.length > 0 ? history[0] : null;
  const lastBest = lastSession ? bestSet(lastSession.sets, basis) : null;

  const loggedToday = toWorkoutSets(entry);
  /** At least one set with real numbers in it — see the Done button below. */
  const anySetLogged = loggedToday.length > 0;
  const todayTop = bestSet(loggedToday, basis);
  /* Sets, not rows: a set dropped into a second weight is still one set. */
  const doneCount = countSets(loggedToday);

  const group = groups.find((item) => item.id === exercise.muscleGroupId);
  const thumb = media.find((item) => item.kind === 'image');

  const update = (index: number, partIndex: number, key: keyof DraftPart, text: string) => {
    setWorkoutSets(exerciseId, sets.map((set, i) => (
      i === index
        ? {
            parts: set.parts.map((part, p) => (
              p === partIndex ? { ...part, [key]: text } : part
            )),
          }
        : set
    )));

    if (key !== 'weightKg') return;
    const weight = parseNumber(text);
    if (weight === null) return;
    if (!celebrated.current.has(weight) && isWeightRecord(weight, historySets)) {
      celebrated.current.add(weight);
      setRecord(weight);
    }
  };

  /**
   * A new set starts empty.
   *
   * It used to copy the previous one, which looked helpful and was not: the
   * numbers were already filled in, so a set you had not done yet counted as
   * logged, and correcting them meant clearing a field before typing.
   *
   * What replaced it is a *placeholder* of the same numbers plus a one-tap
   * repeat chip — the suggestion is visible, but nothing is recorded until it
   * is chosen. Adding a set also does not start the rest timer: rest begins
   * when the bar is racked, not when the number is typed.
   */
  const addSet = () => setWorkoutSets(exerciseId, [...sets, emptyDraftSet()]);

  const removeSet = (index: number) =>
    setWorkoutSets(exerciseId, sets.filter((_, i) => i !== index));

  /**
   * Adds a drop to a set that has already been done.
   *
   * **This is one set, not two.** Stripping a plate and going again without
   * racking the bar is a single set with two pieces of work in it, and logging
   * it as two sets says something that did not happen: it claims a rest
   * between them, and it makes a five-set session read as ten. So the parts
   * live inside the set, share its number, and the chart draws them as one
   * bar in two shades.
   */
  const addPart = (index: number) =>
    setWorkoutSets(exerciseId, sets.map((set, i) => (
      i === index ? { parts: [...set.parts, emptyPart()] } : set
    )));

  /** Removing the only part would leave a set with nothing in it, so it goes. */
  const removePart = (index: number, partIndex: number) => {
    const set = sets[index];
    if (!set || set.parts.length <= 1) {
      removeSet(index);
      return;
    }
    setWorkoutSets(exerciseId, sets.map((item, i) => (
      i === index ? { parts: item.parts.filter((_, p) => p !== partIndex) } : item
    )));
  };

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
    if (!suggestion) return;
    setWorkoutSets(exerciseId, sets.map((set, i) => (
      i === index
        ? {
            parts: set.parts.map((part, p) => (
              p === 0
                ? {
                    reps: String(suggestion.reps),
                    weightKg: bodyweight ? '' : String(suggestion.weightKg),
                  }
                : part
            )),
          }
        : set
    )));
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
          detail={allTime ? `${allTime.reps} reps` : 'nothing logged yet'}
        />
        <MarkPanel
          tone="plain"
          icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
          label="Last time"
          set={lastBest}
          basis={basis}
          detail={
            lastSession
              ? `${lastSession.sets.length} sets · ${relativeDay(lastSession.date)}`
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
        Section five: the way out.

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
        caption="Technique, media, history and charts — the sets here are kept."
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
            <Image source={{ uri: thumb.uri }} style={styles.detailThumb} resizeMode="cover" />
          ) : (
            <View style={[styles.detailThumb, styles.detailThumbEmpty]}>
              <BarbellIcon size={19} color={colors.textFaint} />
            </View>
          )}
          <View style={styles.detailText}>
            <Text style={styles.detailTitle}>Open exercise details</Text>
            <Text style={styles.detailSub} numberOfLines={1}>
              {[
                `${history.length} past session${history.length === 1 ? '' : 's'}`,
                media.length > 0 ? `${media.length} media` : null,
                exercise.links.length > 0 ? `${exercise.links.length} links` : null,
              ].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <CaretRightIcon size={16} color={colors.textFaint} />
        </Pressable>

        {exercise.description ? (
          <Text style={styles.description}>{exercise.description}</Text>
        ) : null}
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

/* ------------------------------------------------------------ marks to beat */

interface MarkProps {
  tone: 'gold' | 'plain';
  icon: React.ReactNode;
  label: string;
  set: WorkoutSet | null;
  basis: MeasurementKind;
  detail: string;
}

/**
 * One of the two records at the top.
 *
 * The figure is the largest thing on the panel and the caption under it says
 * what produced it, because "77.5 kg" is only a target if you also know it was
 * a six-rep set rather than a single.
 */
function MarkPanel({ tone, icon, label, set, basis, detail }: MarkProps) {
  const styles = useStyles();

  const gold = tone === 'gold';
  return (
    <View style={[styles.mark, gold && styles.markGold]}>
      <View style={styles.markHead}>
        {icon}
        <Text style={styles.markLabel}>{label.toUpperCase()}</Text>
      </View>
      <Text style={[styles.markValue, gold && { color: colors.gold }]}>
        {set ? measure(set, basis) : '—'}
      </Text>
      <Text style={styles.markDetail} numberOfLines={1}>{detail}</Text>
    </View>
  );
}

/* -------------------------------------------------------------- one set card */

interface SetCardProps {
  index: number;
  set: DraftSet;
  bodyweight: boolean;
  added: boolean;
  /** Offered on the last row only, so there is one suggestion, not a column. */
  suggestion: WorkoutSet | null;
  onChange: (partIndex: number, key: keyof DraftPart, text: string) => void;
  onAddPart: () => void;
  onRemovePart: (partIndex: number) => void;
  onRepeat: () => void;
  onRemove: () => void;
}

/**
 * A set as a card rather than a table row.
 *
 * The number badge fills in when the row is complete, which gives the list a
 * readable state at a glance: solid badges are done, hollow ones are not. That
 * is the same information the old accent-coloured digit carried, at a size you
 * can read without looking closely.
 */
function SetCard({
  index, set, bodyweight, added, suggestion, onChange, onAddPart, onRemovePart,
  onRepeat, onRemove,
}: SetCardProps) {
  const styles = useStyles();

  /*
    The set is complete when its *first* part is, not when all of them are.

    A drop just added is blank by definition, and holding the whole set open
    because of it would un-tick a set that was genuinely done the moment you
    reached for the second weight.
  */
  const first = set.parts[0];
  const reps = parseNumber(first?.reps ?? '');
  const weight = parseNumber(first?.weightKg ?? '');
  const complete = reps !== null && (bodyweight || weight !== null);
  const dropped = set.parts.length > 1;

  /*
    A completed set gets a small scale bounce, so logging one reads as a win
    rather than as a field losing focus.

    Held in `useState` with a lazy initialiser rather than the usual
    `useRef(new Animated.Value(1)).current`. Both give one stable value for the
    life of the component, but reading `.current` during render is exactly what
    a ref is not for, and the rule that says so is right — the value is only
    ever driven from the effect below.
  */
  const [bounce] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!complete) return;
    Animated.sequence([
      Animated.timing(bounce, {
        toValue: 1.14, duration: motion.fast,
        easing: Easing.out(Easing.quad), useNativeDriver: true,
      }),
      Animated.spring(bounce, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  }, [complete, bounce]);

  /* Every part counts towards what the set moved — that is the point of it. */
  const volume = set.parts.reduce((total, part) => {
    const partReps = parseNumber(part.reps);
    const partWeight = parseNumber(part.weightKg);
    if (partReps === null || partWeight === null || partWeight <= 0) return total;
    return total + partReps * partWeight;
  }, 0);

  const showRepeat = suggestion !== null
    && set.parts.length === 1
    && first?.reps === ''
    && first?.weightKg === '';

  return (
    <Card>
      <View style={styles.setHead}>
        <Animated.View
          style={[
            styles.setBadge,
            complete && styles.setBadgeDone,
            { transform: [{ scale: bounce }] },
          ]}
        >
          {complete ? (
            <CheckIcon size={13} color={colors.onAccent} weight="bold" />
          ) : (
            <Text style={styles.setBadgeText}>{index + 1}</Text>
          )}
        </Animated.View>

        <Text style={[styles.setTitle, complete && styles.setTitleDone]}>
          Set {index + 1}
        </Text>

        {/* Says the set holds more than one weight without reading the boxes. */}
        {dropped ? (
          <View style={styles.dropPill}>
            <Text style={styles.dropPillText}>
              {set.parts.length} drops
            </Text>
          </View>
        ) : null}

        {volume > 0 ? (
          <Text style={styles.setVolume}>{formatKg(volume)} moved</Text>
        ) : null}
      </View>

      {/*
        In the corner, out of the row.

        It shared the header row with the badge, the title and the volume,
        so on a set with a long figure the bin drifted left and landed
        wherever the text happened to end. A corner is the same place on
        every card.
      */}
      <Pressable
        style={styles.setRemove}
        onPress={onRemove}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Remove set ${index + 1}`}
      >
        <TrashIcon size={14} color={colors.textFaint} />
      </Pressable>

      {set.parts.map((part, partIndex) => (
        <View key={partIndex}>
          {/*
            Only a drop announces itself. The first part *is* the set, so
            labelling it "Drop 1" would put a word on every card to describe
            the ordinary case.
          */}
          {partIndex > 0 ? (
            <View style={styles.dropHead}>
              <ArrowBendDownRightIcon size={13} color={colors.textFaint} />
              <Text style={styles.dropLabel}>Drop {partIndex}</Text>
              <Pressable
                style={styles.dropRemove}
                onPress={() => onRemovePart(partIndex)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove drop ${partIndex} from set ${index + 1}`}
              >
                <XIcon size={12} color={colors.textFaint} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.setInputs}>
            <NumberBox
              label="Rep :"
              value={part.reps}
              placeholder="--"
              onChangeText={(text) => onChange(partIndex, 'reps', text)}
              accessibilityLabel={
                partIndex === 0
                  ? `Set ${index + 1} reps`
                  : `Set ${index + 1} drop ${partIndex} reps`
              }
            />

            {bodyweight ? (
              <View style={styles.box}>
                <Text style={styles.boxLabel}>Load :</Text>
                <Text style={styles.boxStaticValue}>Bodyweight</Text>
              </View>
            ) : (
              <NumberBox
                label="Load :"
                unit="kg"
                value={part.weightKg}
                placeholder="-- KG"
                prefix={added ? '+' : undefined}
                onChangeText={(text) => onChange(partIndex, 'weightKg', text)}
                accessibilityLabel={
                  partIndex === 0
                    ? `Set ${index + 1} weight in kilograms`
                    : `Set ${index + 1} drop ${partIndex} weight in kilograms`
                }
              />
            )}
          </View>
        </View>
      ))}

      {/*
        The drop control, and why it is not "add set".

        Stripping a plate and going again without racking is one set with two
        pieces of work in it. Logged as two sets it claims a rest that never
        happened and makes a five-set session read as ten — so it lives inside
        the set, under the numbers it continues from.

        Hidden on a bodyweight exercise: there is no weight to drop to, and a
        second part at the same load is just more reps of the same set.
      */}
      {bodyweight ? null : (
        <Pressable
          style={styles.addDrop}
          onPress={onAddPart}
          accessibilityRole="button"
          accessibilityLabel={`Add a drop to set ${index + 1}`}
        >
          <ArrowBendDownRightIcon size={13} color={colors.accent} />
          <Text style={styles.addDropLabel}>
            {dropped ? 'Add another drop' : 'Drop the weight, same set'}
          </Text>
        </Pressable>
      )}

      {showRepeat ? (
        <Pressable
          style={styles.repeat}
          onPress={onRepeat}
          accessibilityRole="button"
          accessibilityLabel="Fill this set with the previous numbers"
        >
          <ArrowUUpLeftIcon size={13} color={colors.accent} />
          <Text style={styles.repeatLabel}>
            Repeat {suggestion.reps}
            {bodyweight ? ' reps' : ` × ${suggestion.weightKg} kg`}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------------------ one box */

interface BoxProps {
  label: string;
  value: string;
  placeholder: string;
  prefix?: string;
  /** Sits after the number, inside the box — "kg". */
  unit?: string;
  onChangeText: (text: string) => void;
  accessibilityLabel: string;
}

/**
 * A labelled number input, on one line.
 *
 * The label lives inside the box because the alternative — a column header
 * over a grid of identical cells — puts the word and the thing it names far
 * enough apart that they have to be matched up by position. Here there is
 * nothing to match: the box says Reps and you type reps into it.
 *
 * **It reads left to right now rather than stacking.** The label sat above
 * the number, which made each box two lines tall and, with two of them side
 * by side, gave a set card two enormous panels for two small numbers. `Reps
 * 8` on one line is the same information in half the width, so the card stops
 * being the widest thing on the screen and a drop underneath it stays
 * readable.
 *
 * The unit goes inside, after the figure, for the same reason it does on the
 * body card: `40 kg` is one measurement, not a number with a caption.
 */
function NumberBox({
  label, value, placeholder, prefix, unit, onChangeText, accessibilityLabel,
}: BoxProps) {
  const styles = useStyles();

  const filled = parseNumber(value) !== null;
  return (
    <View style={[styles.box, filled && styles.boxFilled]}>
      <Text style={[styles.boxLabel, filled && { color: colors.accent }]}>
        {label}
      </Text>
      {prefix ? <Text style={styles.boxPrefix}>{prefix}</Text> : null}
      <TextInput
        style={styles.boxInput}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        // No amount can be negative — see `unsignedText`.
        onChangeText={(typed) => onChangeText(unsignedText(typed))}
        keyboardType="decimal-pad"
        returnKeyType="done"
        accessibilityLabel={accessibilityLabel}
      />
      {/*
        Only once there is a figure for it to belong to.

        The empty box already says `-- KG` in its placeholder, and drawing the
        unit as well put "-- KG kg" in front of someone who has not typed
        anything yet.
      */}
      {unit && filled ? <Text style={styles.boxUnit}>{unit}</Text> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ helpers */

/**
 * The best set in a list, by whichever number this exercise is measured on.
 *
 * A bodyweight movement has no weight to rank by, so its best set is the one
 * with the most reps — ranking those by `weightKg` would have made every set
 * tie at zero and returned whichever came first.
 */
function bestSet(sets: readonly WorkoutSet[], basis: MeasurementKind): WorkoutSet | null {
  if (sets.length === 0) return null;
  const score = (set: WorkoutSet) => (basis === 'bodyweight' ? set.reps : set.weightKg);
  return sets.reduce((best, set) => (score(set) > score(best) ? set : best));
}

/** How one set reads as a headline figure. */
function measure(set: WorkoutSet, basis: MeasurementKind): string {
  if (basis === 'bodyweight') return `${set.reps} reps`;
  return `${basis === 'bodyweight_plus' ? '+' : ''}${formatKg(set.weightKg)}`;
}

/** One set's input box, and the line of type inside it. Both fixed — see `box`. */
const BOX_HEIGHT = 46;
const BOX_ROW = 28;
/**
 * How wide the typed figure is, and how wide the word "Bodyweight" needs.
 *
 * Fixed rather than flexed, and that is the whole of §2. With `flex: 1` each
 * box took half the card whatever was in it, which pushed a right-aligned
 * two-digit number as far from its own label as the card allowed — `Rep :` at
 * one edge and `8` at the other, twice over, for four characters of data.
 * Sized to the figure, the label and the number read as one phrase.
 *
 * 56 holds three digits and the `-- KG` placeholder at this size.
 */
const BOX_FIGURE = 56;
const BOX_WORD = 76;

const useStyles = makeStyles((t) => ({
  missing: { ...typography.row, color: t.colors.textMuted, textAlign: 'center', paddingTop: 40 },

  /* marks to beat */
  marks: { flexDirection: 'row', gap: t.spacing.sm },
  mark: {
    flex: 1,
    gap: 2,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.lg,
  },
  markGold: { backgroundColor: t.colors.goldMuted },
  markHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  markLabel: { ...typography.cardLabel, letterSpacing: 1.2, color: t.colors.textMuted },
  markValue: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  markDetail: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },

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

  /* one set */
  setHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
  setBadge: {
    width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1,
    borderColor: t.colors.divider,
    backgroundColor: t.colors.inset,
  },
  setBadgeDone: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  setBadgeText: {
    ...typography.label,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  setTitle: { ...typography.row, fontWeight: '600', color: t.colors.textSecondary },
  setTitleDone: { color: t.colors.text },
  setVolume: {
    marginLeft: 'auto',
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  setRemove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* A set that holds more than one weight says so beside its number. */
  dropPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.accentMuted,
  },
  dropPillText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    color: t.colors.accent,
  },

  /* Each drop is indented under the part it continues from. */
  dropHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.sm,
  },
  dropLabel: {
    ...typography.cardLabel,
    fontSize: 11,
    letterSpacing: 1.1,
    color: t.colors.textFaint,
  },
  dropRemove: {
    marginLeft: 'auto',
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },

  addDrop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  addDropLabel: { ...typography.label, color: t.colors.accent },

  setInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    paddingTop: t.spacing.md,
  },
  /*
    Every box on a set is exactly this tall, and so is the row of type inside
    it.

    They used to size themselves to their contents, which was fine while both
    held a `TextInput` and broke the moment one of them did not: a bodyweight
    exercise put "Bodyweight" beside a number field and the two boxes came out
    different heights, so the card looked crooked on precisely the exercises
    that have no weight to type. Pinning the box and the row means the shape is
    the same whatever is standing in it — a number, a word, or nothing yet.
  */
  /*
    One line, not two.

    The label used to sit above the number, which made every box two lines
    tall — two of them side by side gave a set card two enormous panels for
    two small numbers, and the card became the widest thing on the screen.
    `Reps 8` reads the same in half the height.
  */
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: BOX_HEIGHT,
    gap: 6,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
  },
  boxFilled: { borderColor: t.colors.accent + '66', backgroundColor: t.colors.accentMuted },
  boxLabel: { ...typography.caption, fontSize: 13, fontWeight: '600', color: t.colors.textMuted },
  boxPrefix: { fontSize: 21, fontWeight: '600', color: t.colors.textMuted },
  boxInput: {
    width: BOX_FIGURE,
    height: BOX_ROW,
    padding: 0,
    /* Left, so the number starts where the label ends: `Rep : 8`, one phrase. */
    textAlign: 'left',
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  /* Inside the box, after the figure: `40 kg` is one measurement. */
  boxUnit: { ...typography.caption, fontSize: 13, fontWeight: '700', color: t.colors.accent },
  boxStaticValue: {
    width: BOX_WORD,
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.textSecondary,
  },

  repeat: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  repeatLabel: { ...typography.label, color: t.colors.accent },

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
  description: {
    ...typography.caption,
    color: t.colors.textSecondary,
    lineHeight: 17,
    paddingHorizontal: t.spacing.md,
    paddingBottom: t.spacing.lg,
  },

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
