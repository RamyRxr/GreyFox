import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import {
  ImageIcon, PlayCircleIcon, PlusIcon, TrashIcon, VideoCameraIcon,
} from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';
import type { DraftMedia } from '@/types';

interface Props {
  media: DraftMedia[];
  onAdd: (kind: 'image' | 'video', uri: string) => void;
  onRemove: (id: string) => void;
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
 * The picker hands back a temporary URI the OS may purge. That is fine while
 * everything is in memory; when persistence lands the file gets copied into
 * the app's document directory and only the filename is stored, because iOS
 * changes the container path between updates and an absolute path silently
 * breaks every image.
 */
export function MediaManager({ media, onAdd, onRemove }: Props) {
  const hasImage = media.some((item) => item.kind === 'image');
  const hasVideo = media.some((item) => item.kind === 'video');

  const pick = async (kind: 'image' | 'video') => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission needed',
        'GreyFox needs access to your photos to attach them to an exercise.',
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === 'image' ? ['images'] : ['videos'],
      quality: 0.8,
    });
    if (result.canceled || result.assets.length === 0) return;
    onAdd(kind, result.assets[0].uri);
  };

  /*
    "Add" offers the choice rather than guessing. Two dedicated slots already
    cover the first of each; once both exist the only remaining question is
    which kind you want more of, and an action sheet is one tap either way.
  */
  const addAnother = () => {
    Alert.alert('Add media', 'What would you like to attach?', [
      { text: 'Photo', onPress: () => pick('image') },
      { text: 'Video', onPress: () => pick('video') },
      { text: 'Cancel', style: 'cancel' },
    ]);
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
            {item.kind === 'image' ? (
              <Image source={{ uri: item.uri }} style={styles.image} resizeMode="cover" />
            ) : (
              <View style={styles.videoTile}>
                <PlayCircleIcon size={24} color={colors.accentBright} weight="fill" />
                <Text style={styles.videoLabel}>Video</Text>
              </View>
            )}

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

        <Slot
          icon={<PlusIcon size={19} color={colors.textMuted} />}
          label="Add"
          muted
          onPress={addAnother}
        />
      </Animated.View>

      <Text style={styles.note}>
        Attach as many photos and clips as you like — a shot of your setup, or a
        video of the movement from the side. They show up here and beside the
        exercise while you are logging a set, which is when a form cue is worth
        most. Tap the bin on a tile to remove it.
      </Text>
    </View>
  );
}

function Slot({
  icon, label, muted, onPress,
}: {
  icon: React.ReactNode;
  label: string;
  muted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.slot, muted && styles.slotMuted, pressed && styles.slotPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Add a ${label.toLowerCase()}`}
    >
      {icon}
      <Text style={[styles.slotLabel, muted && styles.slotLabelMuted]}>{label}</Text>
    </Pressable>
  );
}

const TILE = 78;

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.inset,
  },
  image: { width: '100%', height: '100%' },
  videoTile: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  videoLabel: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.warm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slot: {
    width: TILE,
    height: TILE,
    borderRadius: radius.xl,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  slotMuted: { borderColor: colors.divider },
  slotPressed: { opacity: 0.6 },
  slotLabel: { ...typography.caption, fontSize: 12, color: colors.accent },
  slotLabelMuted: { color: colors.textMuted },
  note: { ...typography.caption, fontSize: 12, color: colors.textFaint, lineHeight: 16 },
});
