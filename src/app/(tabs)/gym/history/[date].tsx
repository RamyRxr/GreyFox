import { useLocalSearchParams, useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import {
  Badge, Card, CardLabel, DetailHero, EmptyState, Screen, ScreenHeader,
  SectionDivider, StatRow, StatTile,
} from '@/components';
import { useWorkoutHistory } from '@/features/gym';
import { countSets, formatKg, groupSets, relativeDay } from '@/lib';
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

  const [index, setIndex] = useState(() => {
    const found = history.findIndex((session) => session.date === params.date);
    return found === -1 ? 0 : found;
  });

  const session = history[index];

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
  const volume = session.entries.reduce(
    (sum, entry) => sum + entry.sets.reduce((v, set) => v + set.reps * set.weightKg, 0),
    0,
  );
  const best = Math.max(
    ...session.entries.flatMap((entry) => entry.sets.map((set) => set.weightKg)),
    0,
  );

  // history[0] is the newest, so "newer" means a lower index.
  const hasNewer = index > 0;
  const hasOlder = index < history.length - 1;

  return (
    <Screen>
      {/* The header says what kind of screen this is; the session names
          itself in the body. See `DetailHero`. */}
      <ScreenHeader variant="page" title="Session" subtitle="Workout log" />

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
        <StatTile value={String(sets)} label="sets" />
        <StatTile value={formatKg(volume)} label="volume" />
      </StatRow>

      <SectionDivider
        label="Exercises"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={String(session.entries.length)}
      />

      {session.entries.map((entry) => {
        const topSet = Math.max(...entry.sets.map((set) => set.weightKg), 0);
        return (
          <Card key={entry.exerciseId}>
            <CardLabel
              action={
                topSet === best && best > 0 ? <Badge label="Top set" /> : undefined
              }
            >
              {entry.name}
            </CardLabel>

            <View style={styles.sets}>
              {/*
                One chip per set, not per row. A dropped set keeps its parts
                inside a single chip joined by an arrow — `8×14 → 4×12` — so
                the row still reads as the number of sets that were done.
              */}
              {groupSets(entry.sets).map((set, setIndex) => (
                <View key={setIndex} style={styles.setChip}>
                  {set.map((part, partIndex) => (
                    <Fragment key={partIndex}>
                      {partIndex > 0 ? <Text style={styles.setDrop}>→</Text> : null}
                      <Text style={styles.setReps}>{part.reps}</Text>
                      <Text style={styles.setTimes}>×</Text>
                      <Text style={styles.setWeight}>{part.weightKg}</Text>
                    </Fragment>
                  ))}
                </View>
              ))}
            </View>

            {entry.note ? <Text style={styles.note}>{entry.note}</Text> : null}

            <Pressable
              style={styles.open}
              onPress={() => router.push(`/gym/exercise/${entry.exerciseId}`)}
              accessibilityRole="button"
            >
              <Text style={styles.openLabel}>Open exercise</Text>
              <CaretRightIcon size={13} color={colors.accent} />
            </Pressable>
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

const useStyles = makeStyles((t) => ({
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
  sets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
  },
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
  note: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontStyle: 'italic',
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
  },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  openLabel: { ...typography.label, color: t.colors.accent },
  hint: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
