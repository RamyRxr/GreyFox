import { useState } from 'react';
import { Text, View } from 'react-native';

import { Card } from '../layout/card';
import { WindowFrame } from '../layout/window-frame';
import { Button } from '../ui/button';
import { Chip, ChipRow } from '../ui/chip';
import { Field } from '../ui/field';
import { StepButton } from '../ui/step-button';
import { KindIcon } from './kind-icon';
import {
  useCardioTypes, useSessionCorrections, type SessionInput,
} from '@/features/cardio';
import { sessionWeight } from '@/features/cardio/weight';
import { useStrings } from '@/i18n';
import {
  addDays, caloriesAfterCorrection, formatTimeOfDay, readSessionForm, sessionCalories,
  startedAtOn, todayKey, type SessionFormText,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioSession, CardioType, DateKey } from '@/types';

interface Props {
  visible: boolean;
  /** The session being corrected; null writes a new one. */
  session: CardioSession | null;
  /** The day a new session starts on. */
  date: DateKey;
  typesById: ReadonlyMap<string, CardioType>;
  onClose: () => void;
}

/** A session's figures as the form's boxes, so a correction starts from what is stored. */
function textFor(session: CardioSession | null, decimal: string): SessionFormText {
  if (!session) return { hours: '', minutes: '', seconds: '', distanceKm: '', time: '' };
  const total = session.durationSeconds;
  return {
    hours: String(Math.floor(total / 3600)),
    minutes: String(Math.floor((total % 3600) / 60)),
    seconds: total % 60 === 0 ? '' : String(total % 60),
    distanceKm: String(Math.round(session.distanceM) / 1000).replace('.', decimal),
    time: formatTimeOfDay(session.startedAt),
  };
}

/**
 * A cardio session typed in, or a finished one corrected.
 *
 * What is typed is read by `readSessionForm` (pure, tested), which refuses
 * what cannot be a session — no time, no distance, a speed no person moves
 * at — so a typo never becomes the fastest run of the year in Records.
 * Calories are shown as they will be stored, from the same model a recorded
 * session uses, and a correction recomputes them only when what they depend
 * on changed (`caloriesAfterCorrection`).
 */
export function SessionFormWindow({ visible, session, date, typesById, onClose }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.sessionForm;
  const liveTypes = useCardioTypes();
  const { addManualSession, correctSession } = useSessionCorrections();

  // An archived activity still offered when it is the one being corrected.
  const current = session ? typesById.get(session.cardioTypeId) : undefined;
  const types = current && !liveTypes.some((type) => type.id === current.id)
    ? [current, ...liveTypes]
    : liveTypes;

  /*
    The activity picked, or null for the default: the session's own, else the
    first activity. Worked out on every render rather than once, because the
    activities load a moment after the window opens — read at that first
    render, the default was "none" and nothing was selected.
  */
  const [picked, setTypeId] = useState<string | null>(null);
  const typeId = picked ?? session?.cardioTypeId ?? types[0]?.id ?? '';
  const [day, setDay] = useState<DateKey>(session?.sessionDate ?? date);
  const [text, setText] = useState<SessionFormText>(() => textFor(session, t.numbers.decimal));
  const [tried, setTried] = useState(false);

  const type = types.find((candidate) => candidate.id === typeId);
  const read = readSessionForm(text);
  const today = todayKey();

  const weightKg = sessionWeight(day).kg;
  const calories = read.ok && type
    ? session
      ? caloriesAfterCorrection(
        {
          kind: current?.kind ?? type.kind,
          durationSeconds: session.durationSeconds,
          distanceM: session.distanceM,
          calories: session.calories,
        },
        { kind: type.kind, durationSeconds: read.durationSeconds, distanceM: read.distanceM },
        weightKg,
      )
      : sessionCalories(type.kind, weightKg, [{ seconds: read.durationSeconds, metres: read.distanceM }])
    : null;

  const set = (patch: Partial<SessionFormText>) => setText((was) => ({ ...was, ...patch }));

  const save = () => {
    setTried(true);
    if (!read.ok || !type) return;
    const input: SessionInput = {
      type,
      date: day,
      startedAt: startedAtOn(day, read.startMinutes),
      durationSeconds: read.durationSeconds,
      distanceM: read.distanceM,
    };
    if (session) correctSession(session, current, input);
    else addManualSession(input);
    onClose();
  };

  return (
    <WindowFrame
      visible={visible}
      size="large"
      title={session ? words.editTitle : words.newTitle}
      subtitle={session ? t.dates.fullDate(session.sessionDate) : words.newSubtitle}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" label={t.common.cancel} onPress={onClose} style={styles.action} />
          <Button label={t.common.save} onPress={save} style={styles.action} />
        </>
      }
    >
      <Text style={styles.label}>{words.activity}</Text>
      <ChipRow>
        {types.map((candidate) => (
          <Chip
            key={candidate.id}
            label={candidate.name}
            selected={candidate.id === typeId}
            onPress={() => setTypeId(candidate.id)}
            icon={(
              <KindIcon
                kind={candidate.kind}
                size={14}
                color={candidate.id === typeId ? colors.accent : colors.textSecondary}
              />
            )}
          />
        ))}
      </ChipRow>

      <Text style={styles.label}>{words.day}</Text>
      <View style={styles.day}>
        <StepButton direction={-1} onPress={() => setDay(addDays(day, -1))} label={words.previousDay} />
        <Text style={styles.dayLabel}>{t.dates.fullDate(day)}</Text>
        <StepButton
          direction={1}
          disabled={day >= today}
          onPress={() => setDay(addDays(day, 1))}
          label={words.nextDay}
        />
      </View>

      <Card>
        <View style={styles.fields}>
          <Field
            label={words.startTime} value={text.time} placeholder="07:30"
            keyboardType="numeric" onChangeText={(time) => set({ time })}
          />
          <Text style={styles.label}>{words.duration}</Text>
          <View style={styles.row}>
            <View style={styles.cell}>
              <Field
                label={words.hours} value={text.hours} placeholder="0"
                keyboardType="numeric" onChangeText={(hours) => set({ hours })}
              />
            </View>
            <View style={styles.cell}>
              <Field
                label={words.minutes} value={text.minutes} placeholder="45"
                keyboardType="numeric" onChangeText={(minutes) => set({ minutes })}
              />
            </View>
            <View style={styles.cell}>
              <Field
                label={words.seconds} value={text.seconds} placeholder="0"
                keyboardType="numeric" onChangeText={(seconds) => set({ seconds })}
              />
            </View>
          </View>
          <Field
            label={words.distance} value={text.distanceKm} suffix="km"
            placeholder={`8${t.numbers.decimal}2`}
            keyboardType="decimal-pad" onChangeText={(distanceKm) => set({ distanceKm })}
          />
        </View>
      </Card>

      {tried && !read.ok ? <Text style={styles.problem}>{words.problems[read.problem]}</Text> : null}

      <View style={styles.calories}>
        <Text style={styles.label}>{words.calories}</Text>
        <Text style={styles.caloriesValue}>{calories === null ? '—' : t.format.kcal(calories)}</Text>
        <Text style={styles.hint}>{words.caloriesHint}</Text>
      </View>

      {session ? <Text style={styles.hint}>{words.recordedNote}</Text> : null}
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  action: { flex: 1 },
  label: { ...typography.label, color: t.colors.textSecondary },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
  },
  dayLabel: { ...typography.row, color: t.colors.text, fontWeight: '600' },
  fields: { gap: t.spacing.md, padding: t.spacing.md },
  row: { flexDirection: 'row', gap: t.spacing.sm },
  cell: { flex: 1 },
  problem: { ...typography.caption, color: t.colors.warm, textAlign: 'center' },
  calories: { alignItems: 'center', gap: 2 },
  caloriesValue: { ...typography.value, color: t.colors.accent, fontVariant: ['tabular-nums'] },
  hint: { ...typography.caption, color: t.colors.textMuted, textAlign: 'center' },
}));
