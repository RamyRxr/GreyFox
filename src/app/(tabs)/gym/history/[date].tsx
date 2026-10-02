import { useLocalSearchParams, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CaretLeftIcon, CaretRightIcon, FloppyDiskIcon,
} from 'phosphor-react-native';

import {
  Badge, Card, DetailHero, EmptyState, Screen, ScreenHeader,
  SectionDivider, StatRow, StatTile,
} from '@/components';
import {
  useExerciseThumbnails, useLoadResolver, useSessionVolume,
  useTemplateActions, useWorkoutHistory, useWorkoutTemplates,
} from '@/features/gym';
import { countSets, formatKg, groupSets, plural, relativeDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

/**
 * One finished session, with the ones either side of it a tap away.
 *
 * Stepping between sessions matters more than stepping between dates: rest
 * days are gaps, and paging through them one calendar day at a time to reach
 * last Tuesday's workout is tedious. The arrows move through *sessions*, so
 * every press lands on something worth reading.
 */
export default function WorkoutSessionScreen() {
  const styles = useStyles();

  const router = useRouter();
  const params = useLocalSearchParams<{ date: string }>();
  const history = useWorkoutHistory();
  const thumbnails = useExerciseThumbnails();
  const templates = useWorkoutTemplates();
  const { addTemplate, addExerciseToTemplate } = useTemplateActions();

  const [index, setIndex] = useState(() => {
    const found = history.findIndex((session) => session.date === params.date);
    return found === -1 ? 0 : found;
  });

  const session = history[index];

  /*
    What each set moved and what the day came to, both scored against the body
    weight in force on *this* session's date rather than today's. Scoring a
    session from March against this morning's reading would rewrite it every
    time you step on the scales — see `useLoadResolver`.

    Above the "not found" guard below, because a hook cannot be called after an
    early return: stepping off the end of the history would change how many
    hooks this component ran and React would throw.
  */
  const load = useLoadResolver();
  const volumeOf = useSessionVolume();

  if (!session) {
    return (
      <Screen>
        <ScreenHeader variant="page" title="Session" subtitle="Workout log" />
        <Card>
          <EmptyState
            title="Session not found"
            hint="It may have been cleared when the app restarted."
          />
        </Card>
      </Screen>
    );
  }

  // Sets, not rows: a set dropped into a second weight is still one set.
  const sets = session.entries.reduce((count, entry) => count + countSets(entry.sets), 0);
  /*
    Both through the load rule, not through `weightKg`.

    These two figures at the top of the screen were reducing over the stored
    number while the per-exercise rows below them already resolved it, so a
    session of pull-ups headlined "0 kg moved, best 0 kg" above rows that
    named the real loads. See `useSessionVolume` and `useLoadResolver`.
  */
  const volume = volumeOf(session);
  const best = Math.max(
    ...session.entries.flatMap((entry) =>
      entry.sets.map((set) => load(entry.exerciseId, session.date, set))),
    0,
  );

  /*
    Whether this session is already a template.

    Matched on the exercises it holds, in order, rather than on a name — the
    same reasoning as the meal bookmark. A template is the *shape* of a day,
    so a session whose shape is already saved should offer nothing, whatever
    that template happens to be called.
  */
  const shape = session.entries.map((entry) => entry.exerciseId);
  const savedAs = templates.find((template) =>
    template.exerciseIds.length === shape.length
    && template.exerciseIds.every((id, at) => id === shape[at])) ?? null;

  const saveAsTemplate = () => {
    if (savedAs || shape.length === 0) return;
    const id = addTemplate({
      name: session.templateName ?? `Session ${session.date}`,
      description: `Saved from the session on ${session.date}.`,
      restSeconds: null,
      plannedMinutes: session.minutes,
    });
    shape.forEach((exerciseId) => addExerciseToTemplate(id, exerciseId));
  };

  // history[0] is the newest, so "newer" means a lower index.
  const hasNewer = index > 0;
  const hasOlder = index < history.length - 1;

  return (
    <Screen>
      {/*
        The header says what kind of screen this is; the session names itself
        in the body. See `DetailHero`.

        The control is "save as template", which is the only verb a *finished*
        session has. Nothing here can be edited — it is a record of what
        happened — but a session worth reading back is usually one worth
        repeating, and this is the moment you know that. It is disabled once
        a template of the same shape exists, rather than silently making a
        second copy of it.
      */}
      <ScreenHeader
        variant="page"
        title="Session"
        subtitle="Workout log"
        control={
          <Pressable
            style={[styles.save, savedAs && styles.saveOn]}
            onPress={savedAs ? undefined : saveAsTemplate}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityState={{ disabled: savedAs !== null }}
            accessibilityLabel={
              savedAs
                ? `Already saved as the template "${savedAs.name}"`
                : 'Save this session as a template'
            }
          >
            <FloppyDiskIcon
              size={16}
              color={savedAs ? colors.onAccent : colors.accent}
              weight={savedAs ? 'fill' : 'regular'}
            />
          </Pressable>
        }
      />

      <DetailHero
        name={session.templateName ?? 'Workout'}
        meta={`${session.date} · ${relativeDay(session.date)}`}
      />

      <View style={styles.stepper}>
        <Step
          direction={-1}
          disabled={!hasOlder}
          onPress={() => setIndex((current) => current + 1)}
          label="Older session"
        />
        <Text style={styles.stepperLabel}>
          Session {history.length - index} of {history.length}
        </Text>
        <Step
          direction={1}
          disabled={!hasNewer}
          onPress={() => setIndex((current) => current - 1)}
          label="Newer session"
        />
      </View>

      <StatRow>
        <StatTile value={`${session.minutes} min`} label="time" accent />
        <StatTile value={String(sets)} label={plural(sets, 'set')} />
        <StatTile value={formatKg(volume)} label="volume" />
      </StatRow>

      <SectionDivider
        label="Exercises"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={String(session.entries.length)}
      />

      {/*
        One row per exercise: what it was, what was done, and the way in.

        It used to be a stacked card — a label, a wrapped row of chips, then a
        full-width "Open exercise" strip along the bottom — which gave a
        six-exercise session six tall blocks and made the list of what you did
        something to scroll rather than something to read. The thumbnail is
        what makes it scannable: you recognise a movement by its picture long
        before you have read its name.
      */}
      {session.entries.map((entry) => {
        const topSet = Math.max(
          ...entry.sets.map((set) => load(entry.exerciseId, session.date, set)),
          0,
        );
        const thumb = thumbnails[entry.exerciseId];
        return (
          <Card key={entry.exerciseId}>
            <View style={styles.row}>
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
              ) : (
                <View style={[styles.thumb, styles.thumbEmpty]}>
                  <BarbellIcon size={18} color={colors.textFaint} />
                </View>
              )}

              <View style={styles.rowText}>
                <View style={styles.rowHead}>
                  <Text style={styles.rowName} numberOfLines={1}>{entry.name}</Text>
                  {topSet === best && best > 0 ? <Badge label="Top set" /> : null}
                </View>

                <View style={styles.sets}>
                  {/*
                    One chip per set, not per row. A dropped set keeps its
                    parts inside a single chip joined by an arrow —
                    `8×14 → 4×12` — so the row still reads as the number of
                    sets that were done.
                  */}
                  {groupSets(entry.sets).map((set, setIndex) => (
                    <View key={setIndex} style={styles.setChip}>
                      {set.map((part, partIndex) => (
                        <Fragment key={partIndex}>
                          {partIndex > 0 ? <Text style={styles.setDrop}>→</Text> : null}
                          <Text style={styles.setReps}>{part.reps}</Text>
                          <Text style={styles.setTimes}>×</Text>
                          {/*
                            What was moved, not what was typed. A pull-up
                            stores no weight, so this printed `12 × 0` — a set
                            that moved nothing — for the exercises the body
                            weight log exists for. See `loadKg`.
                          */}
                          <Text style={styles.setWeight}>
                            {load(entry.exerciseId, session.date, part)}
                          </Text>
                        </Fragment>
                      ))}
                    </View>
                  ))}
                </View>

                {entry.note ? <Text style={styles.note}>{entry.note}</Text> : null}
              </View>

              {/* On the right, where the way onward lives on every other row. */}
              <Pressable
                style={styles.open}
                onPress={() => router.push(`/gym/exercise/${entry.exerciseId}`)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`See details for ${entry.name}`}
              >
                <Text style={styles.openLabel}>Details</Text>
                <CaretRightIcon size={13} color={colors.accent} />
              </Pressable>
            </View>
          </Card>
        );
      })}

      <Text style={styles.hint}>
        Use the arrows above to step through previous sessions.
      </Text>
    </Screen>
  );
}

function Step({
  direction, onPress, disabled, label,
}: {
  direction: -1 | 1;
  onPress: () => void;
  disabled: boolean;
  label: string;
}) {
  const styles = useStyles();

  const Icon = direction === -1 ? CaretLeftIcon : CaretRightIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.step, disabled && styles.stepDisabled]}
    >
      <Icon size={15} color={colors.textSecondary} />
    </Pressable>
  );
}

/*
  `round1` used to live here, because this screen applied the load rule itself
  and had to tidy the float afterwards. Both now happen inside
  `useLoadResolver`, so there is nothing left to round.
*/

const useStyles = makeStyles((t) => ({
  /* Fills once this session's shape is already a template. */
  save: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
  saveOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },

  /* --- one exercise --- */
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.md,
    padding: t.spacing.md,
  },
  thumb: {
    width: 46,
    height: 46,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 6 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  rowName: { flexShrink: 1, ...typography.row, fontWeight: '600', color: t.colors.text },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
  },
  stepperLabel: { ...typography.label, color: t.colors.textSecondary },
  step: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  stepDisabled: { opacity: 0.3 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  setChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  setReps: { ...typography.value, color: t.colors.text, fontVariant: ['tabular-nums'] },
  setTimes: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  /* The arrow inside a chip: this set carried on at a second weight. */
  setDrop: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.accent,
    paddingHorizontal: 3,
  },
  setWeight: {
    ...typography.value,
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  note: { ...typography.caption, color: t.colors.textMuted, fontStyle: 'italic' },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.accentMuted,
  },
  openLabel: { ...typography.label, color: t.colors.accent },
  hint: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
