import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import {
  BellRingingIcon, MapPinIcon, PauseIcon, PlayIcon, StopIcon, TrashIcon, WarningIcon,
} from 'phosphor-react-native';

import { WindowFrame } from '../layout/window-frame';
import { Button } from '../ui/button';
import { MatrixClock } from '../ui/matrix-clock';
import { FigureCard, FigureGrid } from './figure-card';
import { CardioRouteMap } from './route-map';
import { describeTarget, TargetLine } from './target-line';
import {
  discardRecording, finishRecording, pauseRecording, resumeRecording,
  useLiveFigures, useNow,
} from '@/features/cardio';
import { IN_EXPO_GO } from '@/features/native';
import { formatClock, formatKcal, formatKm, formatSpeed, MAX_ACCURACY_M } from '@/lib';
import type { ActiveRecording } from '@/stores/cardio-recording';
import { colors, makeStyles, motion, typography } from '@/theme';

/** How long an alert's banner stays on the live window. */
const BANNER_MS = 5000;

interface Props {
  visible: boolean;
  active: ActiveRecording;
  /** Closes the window. **The session keeps recording** — that is the whole point of the X. */
  onClose: () => void;
  onFinished: (sessionId: string) => void;
  /** After Discard: nothing left to show. */
  onDiscarded: () => void;
}

/**
 * The run in progress, full size.
 *
 * **The X, and Android's back button, close the window and nothing else.**
 * The session lives in the recorder (`features/cardio/recorder.ts`), not
 * here, so this window can be shut mid-run, the phone locked, another tab
 * opened — and reopened from Today to find the clock where it should be.
 * Only Finish and Discard end a session, and both are in reach only once it
 * is paused, where a stray tap cannot reach them mid-stride.
 */
export function LiveWindow({ visible, active, onClose, onFinished, onDiscarded }: Props) {
  const styles = useStyles();
  const { height } = useWindowDimensions();

  const running = active.clock.runningSince !== null;
  /* No tick while another window covers this one: nothing here can be seen. */
  const now = useNow(running && visible);
  const figures = useLiveFigures(active, now);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const finish = () => {
    try {
      const sessionId = finishRecording();
      if (sessionId) onFinished(sessionId);
    } catch (error) {
      Alert.alert(
        'The session could not be saved',
        `${error instanceof Error ? error.message : String(error)}\n\nIt is still open. Try Finish again.`,
      );
    }
  };

  const discard = () => {
    try {
      discardRecording();
      onDiscarded();
    } catch (error) {
      Alert.alert(
        'The session could not be discarded',
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  return (
    <WindowFrame
      visible={visible}
      size="full"
      title={active.typeName}
      subtitle={describeTarget(active.target)}
      onClose={onClose}
      footer={
        running ? (
          <Button
            label="Pause"
            variant="secondary"
            icon={<PauseIcon size={15} color={colors.text} weight="fill" />}
            onPress={pauseRecording}
            style={styles.control}
          />
        ) : (
          <>
            <Button
              label="Resume"
              variant="secondary"
              icon={<PlayIcon size={15} color={colors.text} weight="fill" />}
              onPress={() => {
                setConfirmingDiscard(false);
                resumeRecording();
              }}
              style={styles.control}
            />
            <Button
              label="Finish"
              icon={<StopIcon size={15} color={colors.onAccent} weight="fill" />}
              onPress={finish}
              style={styles.control}
            />
          </>
        )
      }
    >
      {/*
        The alert just heard, on screen as well — the same words as the
        notification, for when the window is open and the phone in a hand.
      */}
      {active.lastAlert ? (
        <AlertBanner key={active.lastAlert.at} text={active.lastAlert.text} at={active.lastAlert.at} />
      ) : null}

      {active.points.length > 1 ? (
        <CardioRouteMap points={active.points} mode="follow" height={Math.round(height * 0.36)} />
      ) : (
        <MapWaiting active={active} height={Math.round(height * 0.36)} />
      )}

      {figures.progress ? <TargetLine target={active.target} progress={figures.progress} /> : null}

      <FigureGrid>
        <FigureCard label="Distance" value={formatKm(figures.distanceM)} />
        <FigureCard
          label="Duration"
          value={
            <MatrixClock
              value={formatClock(figures.movingSeconds)}
              dotSize={2}
              gap={1}
              color={running ? colors.accent : colors.gold}
            />
          }
        />
        <FigureCard label="Speed" value={formatSpeed(figures.speedKmh)} />
        <FigureCard label="Calories" value={formatKcal(figures.kcal)} />
      </FigureGrid>

      {active.saveFailing ? (
        <Text style={[styles.note, styles.warn]}>
          Your route is not being saved: the phone refused the last write. It is
          kept in memory and saved on Finish — finish soon if this stays.
        </Text>
      ) : null}
      {/* Inside Expo Go the phone is not the reason, and its settings cannot change it. */}
      {active.alertsOnlyInApp ? (
        <Text style={styles.note}>
          {IN_EXPO_GO
            ? 'Alerts show and speak in the app only: Expo Go cannot post notifications. The installed app can.'
            : "Alerts show and speak in the app only: GreyFox cannot post notifications on this phone. Allow them in the phone's settings to hear them with the screen off."}
        </Text>
      ) : null}
      {active.foregroundOnly ? (
        <Text style={styles.note}>
          {IN_EXPO_GO
            ? 'Keep the screen on: Expo Go cannot record in the background. The installed app can.'
            : 'Keep the screen on: this phone would not let GreyFox record in the background.'}
        </Text>
      ) : null}
      {active.weightIsDefault ? (
        <Text style={styles.note}>
          Calories assume 70 kg. Log your weight on Today for an estimate that is yours.
        </Text>
      ) : null}

      {!running ? (
        confirmingDiscard ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>Throw this session away? Its time and route are deleted.</Text>
            <View style={styles.confirmRow}>
              <Button
                label="Keep it"
                variant="secondary"
                onPress={() => setConfirmingDiscard(false)}
                style={styles.control}
              />
              <Button label="Discard" variant="danger" onPress={discard} style={styles.control} />
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setConfirmingDiscard(true)}
            hitSlop={8}
            style={styles.discard}
            accessibilityRole="button"
            accessibilityLabel="Discard this session"
          >
            <TrashIcon size={14} color={colors.warm} />
            <Text style={styles.discardLabel}>Discard session</Text>
          </Pressable>
        )
      ) : null}
    </WindowFrame>
  );
}

/**
 * One alert's banner, gone after `BANNER_MS`.
 *
 * On its own timer rather than the live clock's tick: that tick stops while
 * the session is paused, and a banner timed by it would stay up for the whole
 * pause — hear "1 km", press Pause, and it never leaves. Keyed on the alert,
 * so each new one starts its own five seconds.
 */
function AlertBanner({ text, at }: { text: string; at: number }) {
  const styles = useStyles();
  const [expired, setExpired] = useState(() => Date.now() - at >= BANNER_MS);

  useEffect(() => {
    if (expired) return;
    const id = setTimeout(() => setExpired(true), Math.max(0, BANNER_MS - (Date.now() - at)));
    return () => clearTimeout(id);
  }, [at, expired]);

  if (expired) return null;
  return (
    <Animated.View
      entering={FadeIn.duration(motion.normal)}
      exiting={FadeOut.duration(motion.normal)}
      style={styles.banner}
      accessibilityLiveRegion="polite"
    >
      <BellRingingIcon size={15} color={colors.accent} weight="fill" />
      <Text style={styles.bannerText}>{text}</Text>
    </Animated.View>
  );
}

/**
 * Where the map will be, and why it is not there yet.
 *
 * A distance that is not moving always has a stated reason. Stalled with no
 * explanation is what makes people give up on a tracker mid-run.
 */
function MapWaiting({ active, height }: { active: ActiveRecording; height: number }) {
  const styles = useStyles();

  const { title, hint, warn } = waitingCopy(active);
  return (
    <View style={[styles.waiting, { height }]}>
      {warn
        ? <WarningIcon size={22} color={colors.warm} />
        : <MapPinIcon size={22} color={colors.textFaint} />}
      <Text style={styles.waitingTitle}>{title}</Text>
      <Text style={styles.waitingHint}>{hint}</Text>
    </View>
  );
}

function waitingCopy(active: ActiveRecording): { title: string; hint: string; warn: boolean } {
  switch (active.gps) {
    case 'requesting':
      return { title: 'Asking for location', hint: 'Answer the prompt to record a route', warn: false };
    case 'denied':
      return {
        title: 'No location permission',
        hint: 'Time still records. Distance and route need location access.',
        warn: true,
      };
    case 'unavailable':
      return {
        title: 'Location is unavailable',
        hint: 'Time still records. Check that location is switched on.',
        warn: true,
      };
    case 'paused':
      return { title: 'Paused', hint: 'Resume to carry on recording', warn: false };
    case 'searching':
    case 'tracking':
      return {
        title: 'Finding you',
        hint: active.accuracyM === null
          ? 'Waiting for the first fix'
          : `Accurate to ${Math.round(active.accuracyM)} m — needs ${MAX_ACCURACY_M} m or better`,
        warn: false,
      };
  }
}

const useStyles = makeStyles((t) => ({
  control: { flex: 1 },
  waiting: {
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: t.spacing.xl,
  },
  waitingTitle: { ...typography.row, color: t.colors.textSecondary },
  waitingHint: { ...typography.caption, fontSize: 12, color: t.colors.textFaint, textAlign: 'center' },
  note: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textMuted,
    textAlign: 'center',
  },
  warn: { color: t.colors.warm },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '66',
  },
  bannerText: {
    ...typography.row,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  discard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
  },
  discardLabel: { ...typography.label, color: t.colors.warm },
  confirm: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.warm + '44',
  },
  confirmText: { ...typography.caption, color: t.colors.text, textAlign: 'center' },
  confirmRow: { flexDirection: 'row', gap: t.spacing.sm },
}));
