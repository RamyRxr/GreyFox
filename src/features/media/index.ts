import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import { currentStrings } from '@/i18n/current';

/** A file chosen from the phone's library: what it is, and where the picker left it. */
export interface PickedMedia {
  kind: 'image' | 'video';
  uri: string;
}

interface PickOptions {
  /** What may be chosen. */
  kinds: readonly ('image' | 'video')[];
  /** Several files in one trip through the library, or just one. */
  multiple: boolean;
  /** JPEG quality the picker hands back, 0 to 1. */
  quality: number;
  /**
   * Finishes "GreyFox needs access to your photos …" when access is refused,
   * in the app's language — the caller reads it from its own dictionary.
   */
  reason: string;
}

/**
 * Opens the phone's library and returns what was chosen — empty when the
 * person cancels, refuses access, or the library fails.
 *
 * **One place for the permission and the failure.** Food photos and exercise
 * media each asked for access and caught the picker's errors themselves, with
 * their own wording, so a change to either meant finding both.
 *
 * Errors are shown, not thrown. Every caller is an `onPress` handler, and a
 * rejection escaping one is an unhandled promise — a warning in development
 * and nothing at all in a release build: you would tap Add and the picker
 * would simply not open. The library is another app, and another app can
 * fail.
 *
 * What comes back is the picker's temporary copy. Callers keep it by copying
 * it into the app's own storage — see `db/media-files.ts`.
 */
export async function pickFromLibrary({
  kinds, multiple, quality, reason,
}: PickOptions): Promise<PickedMedia[]> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      const words = currentStrings().data.media;
      Alert.alert(words.permissionTitle, words.permissionBody(reason));
      return [];
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kinds.map((kind) => (kind === 'image' ? 'images' : 'videos')),
      allowsMultipleSelection: multiple,
      quality,
    });
    if (result.canceled) return [];

    return result.assets.map((asset) => ({
      kind: asset.type === 'video' ? 'video' : 'image',
      uri: asset.uri,
    }));
  } catch (cause) {
    Alert.alert(
      currentStrings().data.media.libraryFailed,
      cause instanceof Error ? cause.message : String(cause),
    );
    return [];
  }
}
