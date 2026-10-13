import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { VideoPlayer } from 'expo-video';

import { WindowFrame } from '../layout/window-frame';
import { mediaSource } from '@/features/gym';
import { makeStyles, typography } from '@/theme';
import type { DraftMedia } from '@/types';

/**
 * `expo-video`, if this build has it.
 *
 * **Required rather than imported, and the difference is the whole app.**
 * `expo-video/build/NativeVideoModule.js` calls `requireNativeModule` at
 * module scope, so a static import throws during module evaluation on any
 * build whose native side does not include it. This file is reachable from
 * `components/index.ts` — every screen imports that — so a plain import turns
 * "video is not in this dev client" into a white screen on the Cardio tab.
 *
 * Adding a native dependency always means a new development build. This does
 * not avoid that; it makes the app say so instead of dying, which is the
 * difference between a five-second diagnosis and an afternoon.
 */
const video = loadVideo();

function loadVideo(): typeof import('expo-video') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-video');
  } catch {
    return null;
  }
}

/**
 * Set the rate on a player.
 *
 * A one-line function because the compiler's immutability rule refuses a
 * member write on anything a hook returned, and it is right about almost
 * everything it catches — but a `VideoPlayer` is not React state. It is a
 * handle on a native object whose whole API is imperative, and
 * `playbackRate` is the sanctioned way expo-video changes speed; there is no
 * declarative prop for it. Naming the operation says that out loud rather
 * than leaving a bare assignment that looks like the mistake the rule exists
 * to prevent.
 */
function setRate(player: VideoPlayer, rate: number) {
  player.playbackRate = rate;
}

/**
 * The speeds a form check is actually watched at.
 *
 * Quarter steps, because the useful ones are the slow ones: the point of
 * filming a lift is seeing the rep where the bar path went wrong, and that
 * happens in about a fifth of a second at full speed. The fast end is there
 * for scrubbing past the walk-up.
 */
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

/**
 * Full screen in whatever orientation the clip suits.
 *
 * `default` rather than forcing landscape: a lift filmed from the side is
 * portrait, and turning it sideways to "make it bigger" makes it smaller.
 */
const FULLSCREEN = { enable: true, orientation: 'default' } as const;

interface Props {
  /** The item to show, or null when nothing is open. */
  item: DraftMedia | null;
  onClose: () => void;
}

/**
 * One photo or clip, big enough to actually read.
 *
 * Media used to be 78pt tiles and nothing else — which is a thumbnail, and a
 * thumbnail of your own bar path is a grey smudge. Tapping one opens it here
 * at window size, where the thing it was filmed for is visible.
 *
 * **A window rather than a route.** You are looking at an exercise and you
 * want to see its video; you are not going somewhere. The X puts you back
 * exactly where you were, with the page behind it untouched — including edit
 * mode, which is precisely when you want to check whether the clip you are
 * about to replace is the one you meant.
 */
export function MediaViewer({ item, onClose }: Props) {
  return (
    <WindowFrame
      visible={item !== null}
      size="tall"
      title={item?.kind === 'video' ? 'Video' : 'Photo'}
      subtitle={item?.kind === 'video' ? 'Tap the frame for full screen' : undefined}
      onClose={onClose}
    >
      {/*
        Keyed by id so switching from one clip to another builds a new player
        rather than re-pointing the old one — a reused player keeps the
        previous rate and position, which is the classic way a video viewer
        opens already half-watched at 1.75x.
      */}
      {item ? <Viewed key={item.id} item={item} /> : null}
    </WindowFrame>
  );
}

function Viewed({ item }: { item: DraftMedia }) {
  const styles = useStyles();

  if (item.kind === 'image') {
    return <Image source={mediaSource(item.uri)} style={styles.image} contentFit="contain" />;
  }
  /*
    Split in two so `Clip` can call hooks unconditionally. Whether the native
    module is here is fixed for the life of the app, but it is not fixed at
    the point React needs hook order to be.
  */
  if (!video) return <Unavailable />;
  return <Clip uri={item.uri} />;
}

/** Shown when the running build predates `expo-video` being added. */
function Unavailable() {
  const styles = useStyles();

  return (
    <View style={styles.unavailable}>
      <Text style={styles.unavailableTitle}>Video needs a new build</Text>
      <Text style={styles.unavailableBody}>
        Playback is a native module, so it only appears in a development build
        made after it was added. Run `npx expo run:android` once and clips play
        here. Photos are unaffected.
      </Text>
    </View>
  );
}

/**
 * A clip, with the platform's own controls and one this app adds.
 *
 * `nativeControls` carries play, pause, scrub and full screen — all four are
 * things the OS already does better than a hand-rolled row of buttons, and
 * full screen especially, which needs a whole second presentation to fake.
 *
 * Speed is the one it does not offer, so it is the one written here.
 */
function Clip({ uri }: { uri: string }) {
  const styles = useStyles();

  // Non-null by construction: `Viewed` renders `Unavailable` otherwise.
  const { useVideoPlayer, VideoView } = video!;
  const [speed, setSpeed] = useState(1);
  const player = useVideoPlayer(uri, (instance: VideoPlayer) => {
    instance.loop = true;
    /*
      Without this a clip at 0.25 drops an octave and sounds like a fault.
      Pitch correction is what makes a slowed rep still read as the same rep.
    */
    instance.preservesPitch = true;
    instance.play();
  });

  /*
    The rate is pushed to the player from an effect rather than from the tap.

    A `VideoPlayer` is an external system this component drives, and writing
    to one during an event handler is the mutation the compiler's
    immutability rule is there to catch — the handler is not guaranteed to run
    once. Holding the chosen rate in state and letting an effect synchronise
    the player is the shape effects exist for, and it also survives the player
    being rebuilt under us.
  */
  useEffect(() => { setRate(player, speed); }, [player, speed]);

  return (
    <View style={styles.clipWrap}>
      <VideoView
        style={styles.video}
        player={player}
        nativeControls
        fullscreenOptions={FULLSCREEN}
        allowsPictureInPicture
        contentFit="contain"
      />

      <Text style={styles.speedLabel}>SPEED</Text>
      <View style={styles.speeds}>
        {SPEEDS.map((rate) => {
          const on = rate === speed;
          return (
            <Pressable
              key={rate}
              style={[styles.speed, on && styles.speedOn]}
              onPress={() => setSpeed(rate)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Play at ${rate} times speed`}
            >
              <Text style={[styles.speedText, on && styles.speedTextOn]}>
                {rate}&times;
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  image: {
    width: '100%',
    // Portrait-ish, which is how a phone films a lift and how it photographs
    // a rack. A landscape clip letterboxes inside it; `contain` never crops.
    aspectRatio: 3 / 4,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.inset,
  },
  clipWrap: { gap: t.spacing.md },
  video: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: t.radius.lg,
    backgroundColor: '#000',
  },
  speedLabel: {
    ...typography.cardLabel,
    fontSize: 11,
    letterSpacing: 1.2,
    color: t.colors.textMuted,
  },
  speeds: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  speed: {
    minWidth: 52,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  speedOn: { backgroundColor: t.colors.accentMuted, borderColor: t.colors.accent },
  speedText: {
    ...typography.label,
    fontSize: 13,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  speedTextOn: { color: t.colors.accent, fontWeight: '600' },
  unavailable: {
    gap: 6,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  unavailableTitle: { ...typography.row, fontWeight: '600', color: t.colors.text },
  unavailableBody: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    lineHeight: 17,
  },
}));
