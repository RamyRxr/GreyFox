
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageIcon, PlusIcon, TrashIcon, VideoCameraIcon } from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';
import type { DraftMedia } from '@/types';

interface Props {
  media: DraftMedia[];
  onAdd?: (kind: 'image' | 'video', uri: string) => void;
  onRemove?: (id: string) => void;
  /** Read-only surfaces — the set logger shows media but does not manage it. */
  editable?: boolean;
}

/**
 * Photos and clips for an exercise.
 *
 * Unlimited media per exercise is a locked decision, and this is where they
 * live: attached when the exercise is created or edited, shown wherever the
 * exercise is — including mid-set, where a form cue is worth most.
 *
 * The picker hands back a temporary URI the OS may purge. That is fine while
 * everything is in memory; when persistence lands, the file gets copied into
 * the app's document directory and only the filename is stored, because iOS
 * changes the container path between updates and an absolute path silently
 * breaks every image.
 */
export function MediaStrip({ media, onAdd, onRemove, editable }: Props) {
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
    onAdd?.(kind, result.assets[0].uri);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {media.map((item) => (
          <View key={item.id} style={styles.thumb}>
            {item.kind === 'image' ? (
              <Image source={{ uri: item.uri }} style={styles.image} resizeMode="cover" />
            ) : (
              <View style={styles.videoThumb}>
                <VideoCameraIcon size={20} color={colors.textSecondary} />
              </View>
            )}

            {editable && onRemove ? (
              <Pressable
                style={styles.remove}
                onPress={() => onRemove(item.id)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Remove this media"
              >
                <TrashIcon size={11} color={colors.bg} weight="bold" />
              </Pressable>
            ) : null}
          </View>
        ))}

        {editable ? (
          <>
            <Pressable
              style={styles.slot}
              onPress={() => pick('image')}
              accessibilityRole="button"
              accessibilityLabel="Add a photo"
            >
              <ImageIcon size={18} color={colors.accent} />
              <Text style={styles.slotLabel}>Photo</Text>
            </Pressable>
            <Pressable
              style={styles.slot}
              onPress={() => pick('video')}
              accessibilityRole="button"
              accessibilityLabel="Add a video"
            >
              <PlusIcon size={18} color={colors.accent} />
              <Text style={styles.slotLabel}>Video</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      {media.length === 0 && !editable ? (
        <Text style={styles.note}>
          No photos or videos yet. Add them when you edit this exercise.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slot: {
    width: 76,
    height: 76,
    borderRadius: radius.xl,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  slotLabel: { ...typography.caption, fontSize: 12, color: colors.accent },
  thumb: {
    width: 76,
    height: 76,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.inset,
  },
  image: { width: '100%', height: '100%' },
  videoThumb: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  note: { ...typography.caption, fontSize: 12, color: colors.textFaint, lineHeight: 14 },
});
