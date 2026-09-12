import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ClockCounterClockwiseIcon, FlagIcon, PlayIcon, PlusIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import { Card, Field, Screen, ScreenHeader, SectionDivider } from '@/components';
import { useCardioSessions, useCardioTypes, useMonthlyTotals } from '@/features/cardio';
import { formatDuration, formatKm } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

/** One-tap targets, so the common cases never need the keyboard. */
const PRESETS = [
  { id: 'free', label: 'Free run', km: '' },
  { id: '5k', label: '5 km', km: '5' },
  { id: '10k', label: '10 km', km: '10' },
  { id: '30m', label: '30 min', km: '' },
  { id: '45m', label: '45 min', km: '' },
];

/**
 * `record-setup` — the launchpad.
 *
 * This screen exists to get you out of the door, so it is built around one
 * large Start rather than a form to fill in. Activities are tiles carrying
 * their own month totals, targets are presets, and the last session sits above
 * the button because "what did I do last time" is the question you ask right
 * before setting off.
 */
export default function NewRecordScreen() {
  const router = useRouter();
  const types = useCardioTypes();
  const totals = useMonthlyTotals();
  const sessions = useCardioSessions();

  const [typeId, setTypeId] = useState(types[0]?.id ?? '');
  const [preset, setPreset] = useState('free');
  const [distance, setDistance] = useState('');

  const last = sessions.find((session) => session.cardioTypeId === typeId);

  const start = () =>
    router.push({
      pathname: '/today/record/live',
      // Targets travel as route params rather than being written to the store:
      // nothing is persisted until the session is finished and saved.
      params: { typeId, distance },
    });

  return (
    <Screen>
      <ScreenHeader variant="modal" subtitle="Cardio" title="Start a session" />

      {/* Was a hand-rolled uppercase label; the app has a rule for this. */}
      <SectionDivider
        label="Activity"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
      />

      <View style={styles.section}>
        <View style={styles.grid}>
          {types.map((type) => {
            const selected = type.id === typeId;
            const total = totals[type.id];
            return (
              <Pressable
                key={type.id}
                style={[styles.tile, selected && styles.tileOn]}
                onPress={() => setTypeId(type.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <SneakerMoveIcon
                  size={22}
                  color={selected ? colors.accent : colors.textSecondary}
                />
                <View style={styles.tileText}>
                  <Text style={[styles.tileName, selected && { color: colors.text }]}>
                    {type.name}
                  </Text>
                  <Text style={styles.tileSub}>
                    {total
                      ? `${total.sessions} this month · ${formatKm(total.distanceM, 1)}`
                      : 'No sessions yet'}
                  </Text>
                </View>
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
      </View>

      {/*
        "optional" goes in the rule's action slot rather than beside the
        label — the label says what the section is, and a qualifier inside
        that group reads as part of the name.
      */}
      <SectionDivider
        label="Target"
        icon={<FlagIcon size={13} color={colors.textSecondary} />}
        action={<Text style={styles.optional}>optional</Text>}
      />

      <View style={styles.section}>
        <View style={styles.presets}>
          {PRESETS.map((option) => {
            const selected = option.id === preset;
            return (
              <Pressable
                key={option.id}
                style={[styles.preset, selected && styles.presetOn]}
                onPress={() => {
                  setPreset(option.id);
                  setDistance(option.km);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.presetLabel, selected && { color: colors.accent }]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Field
          label="Or a distance"
          suffix="km"
          keyboardType="decimal-pad"
          value={distance}
          onChangeText={(text) => { setDistance(text); setPreset('custom'); }}
          placeholder="5.0"
        />
      </View>

      {last ? (
        <>
        <SectionDivider
          label="Last time"
          icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
        />
        <Card>
          <View style={styles.last}>
            <Text style={styles.lastValue}>
              {formatKm(last.distanceM)} · {formatDuration(last.durationSeconds)}
            </Text>
            <Text style={styles.lastDate}>{last.sessionDate}</Text>
          </View>
        </Card>
        </>
      ) : null}

      <Pressable style={styles.start} onPress={start} accessibilityRole="button">
        <PlayIcon size={20} color={colors.onAccent} weight="fill" />
        <Text style={styles.startLabel}>Start</Text>
      </Pressable>

      <Text style={styles.hint}>
        GPS tracks time, distance, pace and route.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  optional: { ...typography.caption, fontSize: 12, color: colors.neutral700 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '48%',
    flexGrow: 1,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopColor: colors.edgeHighlight,
    gap: spacing.sm,
  },
  tileOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent + '80' },
  tileText: { gap: 1 },
  tileName: { fontSize: 14, fontWeight: '500', color: colors.textSecondary },
  tileSub: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  tileAdd: {
    width: '48%',
    flexGrow: 1,
    minHeight: 92,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  tileAddLabel: { ...typography.label, color: colors.textMuted },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  preset: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  presetOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  presetLabel: { fontSize: 12.5, color: colors.textSecondary },
  last: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  lastValue: {
    ...typography.row,
    color: colors.text,
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  lastDate: { ...typography.caption, color: colors.textMuted },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: 18,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
  },
  startLabel: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.onAccent,
  },
  hint: { ...typography.caption, color: colors.textFaint, textAlign: 'center' },
});
