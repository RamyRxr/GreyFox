import { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import {
  ImageIcon, PlayCircleIcon, PlusIcon, TrashIcon, VideoCameraIcon,
} from 'phosphor-react-native';

import { MediaViewer } from './media-viewer';
import { colors, makeStyles, typography } from '@/theme';
import type { DraftMedia } from '@/types';

interface Props {
  media: DraftMedia[];
  onAdd: (kind: 'image' | 'video', uri: string) => void;
  onRemove: (id: string) => void;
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
async function pickMedia(
  restrictTo?: 'image' | 'video',
): Promise<{ kind: 'image' | 'video'; uri: string }[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(
      'Permission needed',
      'GreyFox needs access to your photos to attach them to an exercise.',
    );
    return [];
  }

  /*
    The library is another app, and another app can fail.

    Both callers are `onPress` handlers, so a rejection escaping here is an
    unhandled promise: a warning in development and **nothing at all** in a
    release build. You would tap Add, the picker would not open, and the app
    would have no opinion about it. `db/write.ts` makes this same argument
    about writes and wraps them in `guard`; this is the read half of it.

    Cancelling is not a failure and is already handled below.
  */
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: restrictTo
        ? [restrictTo === 'image' ? 'images' : 'videos']
        : ['images', 'videos'],
      /*
        Several at once.

        An exercise is allowed as many photos and clips as you like, and
        picking them one at a time meant one round trip through the library
        per file — six photos of a setup was six trips. The picker already
        does multi-select; it was simply not being asked for.
      */
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (result.canceled) return [];

    return result.assets.map((asset) => ({
      kind: (asset.type === 'video' ? 'video' : 'image') as 'image' | 'video',
      uri: asset.uri,
    }));
  } catch (cause) {
    Alert.alert(
      'Could not open your library',
      cause instanceof Error ? cause.message : String(cause),
    );
    return [];
  }
}

/**
 * The "+" that belongs to the media section, for the rule above it.
 *
 * It used to be a third dashed tile sitting inside the row beside the Photo
 * and Video slots, which made three controls that look alike mean two
 * different things: two of them say *what is missing*, and the third is
 * simply the way to add anything. Moving it onto the section rule — where
 * every other section in this app keeps its control — leaves the row saying
 * only one thing.
 */
export function MediaAddButton({ onAdd }: { onAdd: Props['onAdd'] }) {
  const styles = useStyles();

  const add = async () => {
    for (const item of await pickMedia()) onAdd(item.kind, item.uri);
  };

  return (
    <Pressable
      style={styles.sectionAdd}
      onPress={add}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel="Add a photo or video"
    >
      <PlusIcon size={14} color={colors.accent} weight="bold" />
    </Pressable>
  );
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

  const [openId, setOpenId] = useState<string | null>(null);
  const hasImage = media.some((item) => item.kind === 'image');
  const hasVideo = media.some((item) => item.kind === 'video');

  const pick = async (kind?: 'image' | 'video') => {
    for (const item of await pickMedia(kind)) onAdd(item.kind, item.uri);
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
              accessibilityLabel={`Open this ${item.kind}`}
            >
              {item.kind === 'image' ? (
                <Image source={{ uri: item.uri }} style={styles.image} resizeMode="cover" />
              ) : (
                <View style={styles.videoTile}>
                  <PlayCircleIcon size={24} color={colors.accentBright} weight="fill" />
                  <Text style={styles.videoLabel}>Video</Text>
                </View>
              )}
            </Pressable>

            <Pressable
              style={styles.remove}
              onPress={() => onRemove(item.id)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove this ${item.kind}`}
            >
              <TrashIcon size={11} color={colors.bg} weight="bold" />
            </Pressable>
          </Animated.View>
        ))}

        {/* A slot only for a kind there is none of yet. */}
        {!hasImage ? (
          <Slot
            icon={<ImageIcon size={19} color={colors.accent} />}
            label="Photo"
            onPress={() => pick('image')}
          />
        ) : null}

        {!hasVideo ? (
          <Slot
            icon={<VideoCameraIcon size={19} color={colors.accent} />}
            label="Video"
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
        <Slot
          icon={<PlusIcon size={19} color={colors.textMuted} />}
          label="More"
          muted
          onPress={() => pick()}
        />
      </Animated.View>

      <MediaViewer
        item={media.find((item) => item.id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </View>
  );
}

function Slot({
  icon, label, muted, onPress,
}: {
  icon: React.ReactNode;
  label: string;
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
      accessibilityLabel={muted ? 'Add photos or videos' : `Add a ${label.toLowerCase()}`}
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
  /* On the section rule, so it sits level with the label beside it. */
  sectionAdd: {
    width: 26,
    height: 26,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
}));
