import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import {
  ImageIcon, PlayCircleIcon, PlusIcon, TrashIcon, VideoCameraIcon,
} from 'phosphor-react-native';

import { MediaViewer } from './media-viewer';
import { mediaSource } from '@/features/gym';
import { pickFromLibrary, type PickedMedia } from '@/features/media';
import { useStrings } from '@/i18n';
import { currentStrings } from '@/i18n/current';
import { colors, makeStyles, typography } from '@/theme';
import type { DraftMedia } from '@/types';

interface Props {
  media: DraftMedia[];
  /**
   * Omit both to show the media without changing it — no remove buttons, no
   * slots to add more — the way the set logger shows an exercise's pictures
   * mid-workout. A tile still opens to full size.
   */
  onAdd?: (kind: 'image' | 'video', uri: string) => void;
  onRemove?: (id: string) => void;
}

/**
 * Opens the library and reports what came back.
 *
 * **It does not ask first.** There used to be an "Add media" alert offering
 * Photo or Video, whose only job was deciding which `mediaTypes` to pass — a
 * question the picker itself answers, since the file you choose already *is*
 * one or the other. Asking put a decision in front of the user that the app
 * was about to be told anyway.
 *
 * A plain function, not a hook: both the slots inside the section and the
 * button on its rule need it, and the only thing it closes over is the
 * picker.
 */
function pickMedia(
  reason: string,
  restrictTo?: 'image' | 'video',
): Promise<PickedMedia[]> {
  return pickFromLibrary({
    kinds: restrictTo ? [restrictTo] : ['image', 'video'],
    /*
      Several at once.

      An exercise is allowed as many photos and clips as you like, and
      picking them one at a time meant one round trip through the library
      per file — six photos of a setup was six trips.
    */
    multiple: true,
    quality: 0.8,
    reason,
  });
}

/**
 * Attaches each picked file through `attach`, and says so when one cannot be.
 *
 * Attaching copies the file into the app's own storage, and a copy can fail:
 * the phone is out of space, or the library holds the photo only in the cloud.
 * That used to escape as an unhandled promise — in a release build, nothing at
 * all: you picked a photo and it simply never appeared. Now the rest are still
 * attached and the ones that were not are named.
 *
 * Shared by the media section and by a new exercise's form, whose photos are
 * attached once the save has given it an id — one wording for both.
 */
export function attachAll(
  items: readonly { kind: 'image' | 'video'; uri: string }[],
  attach: (kind: 'image' | 'video', uri: string) => void,
): void {
  let failed = 0;
  let reason = '';
  for (const item of items) {
    try {
      attach(item.kind, item.uri);
    } catch (cause) {
      failed += 1;
      reason = cause instanceof Error ? cause.message : String(cause);
    }
  }
  if (failed === 0) return;
  // Read here, not passed in: the form host calls this after its save, outside any render.
  const words = currentStrings().gym.media;
  Alert.alert(words.attachFailed(failed), words.attachFailedBody(reason));
}

/**
 * Photos and clips for an exercise, with slots for the ones not added yet.
 *
 * **Empty slots, not an empty box.** A section that renders nothing until it
 * has content cannot tell you what it is for, and "no media" and "this feature
 * does not work" look identical. A dashed photo slot and a dashed video slot
 * say what belongs here and are themselves the way to add it.
 *
 * The slots are *remaining* slots: real media renders first, in the order it
 * was added, and a placeholder appears only for a kind you have none of. Add a
 * video first and the video plays first, with the photo slot after it — the
 * section reflects what you did rather than a fixed layout.
 *
 * **A tile opens.** The viewer lives here rather than in each screen that
 * renders this, so every place media appears can be looked at — the detail
 * page and the edit form both, and the edit form especially, since deciding
 * whether to replace a clip means watching the one you have.
 *
 * The picker hands back a temporary URI the OS may purge. That is fine while
 * everything is in memory; when persistence lands the file gets copied into
 * the app's document directory and only the filename is stored, because iOS
 * changes the container path between updates and an absolute path silently
 * breaks every image.
 */
export function MediaManager({ media, onAdd, onRemove }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.gym.media;

  const [openId, setOpenId] = useState<string | null>(null);
  const hasImage = media.some((item) => item.kind === 'image');
  const hasVideo = media.some((item) => item.kind === 'video');

  const pick = async (kind?: 'image' | 'video') => {
    if (onAdd) attachAll(await pickMedia(words.pickReason, kind), onAdd);
  };

  return (
    <View style={styles.wrap}>
      <Animated.View style={styles.row} layout={LinearTransition.springify()}>
        {media.map((item) => (
          <Animated.View
            key={item.id}
            style={styles.tile}
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(140)}
            layout={LinearTransition.springify()}
          >
            <Pressable
              style={styles.tileOpen}
              onPress={() => setOpenId(item.id)}
              accessibilityRole="button"
              accessibilityLabel={words.open(item.kind)}
            >
              {item.kind === 'image' ? (
                <Image source={mediaSource(item.uri)} style={styles.image} contentFit="cover" />
              ) : (
                <View style={styles.videoTile}>
                  <PlayCircleIcon size={24} color={colors.accentBright} weight="fill" />
                  <Text style={styles.videoLabel}>{words.video}</Text>
                </View>
              )}
            </Pressable>

            {onRemove ? (
              <Pressable
                style={styles.remove}
                onPress={() => onRemove(item.id)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={words.remove(item.kind)}
              >
                <TrashIcon size={11} color={colors.bg} weight="bold" />
              </Pressable>
            ) : null}
          </Animated.View>
        ))}

        {/* A slot only for a kind there is none of yet. */}
        {onAdd && !hasImage ? (
          <Slot
            icon={<ImageIcon size={19} color={colors.accent} />}
            label={words.photo}
            accessibilityLabel={words.addPhoto}
            onPress={() => pick('image')}
          />
        ) : null}

        {onAdd && !hasVideo ? (
          <Slot
            icon={<VideoCameraIcon size={19} color={colors.accent} />}
            label={words.video}
            accessibilityLabel={words.addVideo}
            onPress={() => pick('video')}
          />
        ) : null}

        {/*
          Back in the row, at the end of it.

          It was moved onto the section rule and that was half right: the
          rule is where a section's control belongs, and it is still there.
          But the two dashed slots say "a photo goes here" and "a clip goes
          here", and after both are filled the row had nothing left saying
          "and more". This is that — in line with the tiles, where the thing
          it adds will appear.
        */}
        {onAdd ? (
          <Slot
            icon={<PlusIcon size={19} color={colors.textMuted} />}
            label={words.more}
            accessibilityLabel={words.addMore}
            muted
            onPress={() => pick()}
          />
        ) : null}
      </Animated.View>

      <MediaViewer
        item={media.find((item) => item.id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </View>
  );
}

function Slot({
  icon, label, accessibilityLabel, muted, onPress,
}: {
  icon: React.ReactNode;
  label: string;
  /** What the slot does, read out: "Add a photo". */
  accessibilityLabel: string;
  /** The catch-all slot, which names no particular kind. */
  muted?: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.slot,
        muted && styles.slotMuted,
        pressed && styles.slotPressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {icon}
      <Text style={[styles.slotLabel, muted && styles.slotLabelMuted]}>{label}</Text>
    </Pressable>
  );
}

const TILE = 78;

const useStyles = makeStyles((t) => ({
  /*
    Padded at the top as well as the sides.

    It had none, so the first row of tiles sat against the card's own top edge
    — the dashed slot border and the card border became one doubled line, and
    the section read as starting above where it does.
  */
  wrap: { padding: t.spacing.lg },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: t.radius.xl,
    overflow: 'hidden',
    backgroundColor: t.colors.inset,
  },
  tileOpen: { flex: 1 },
  image: { width: '100%', height: '100%' },
  videoTile: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  videoLabel: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: t.colors.warm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slot: {
    width: TILE,
    height: TILE,
    borderRadius: t.radius.xl,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '55',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  slotMuted: { borderColor: t.colors.divider },
  slotPressed: { opacity: 0.6 },
  slotLabel: { ...typography.caption, fontSize: 12, color: t.colors.accent },
  slotLabelMuted: { color: t.colors.textMuted },
}));
