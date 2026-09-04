import { useState } from 'react';
import {
  StyleSheet, Text, View, Pressable, FlatList,
} from 'react-native';
import { PlusIcon, TrashIcon } from 'phosphor-react-native';

import { colors, spacing, radius, typography } from '@/theme';
import type { DraftMedia } from '@/types';

interface Props {
  media: DraftMedia[];
  onAdd?: () => void;
  onDelete?: (index: number) => void;
  title?: string;
}

export function MediaGallery({
  media, onAdd, onDelete, title = 'Media',
}: Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const handleDeleteMedia = (index: number) => {
    if (onDelete) {
      onDelete(index);
      setSelectedIndex(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {onAdd && (
          <Pressable
            style={styles.addButton}
            onPress={onAdd}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Add ${title}`}
          >
            <PlusIcon size={18} color={colors.accent} />
          </Pressable>
        )}
      </View>

      {media.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No {title.toLowerCase()} yet</Text>
          {onAdd && (
            <Pressable style={styles.emptyButton} onPress={onAdd}>
              <Text style={styles.emptyButtonText}>Add {title}</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <FlatList
            data={media}
            keyExtractor={(_, index) => `media-${index}`}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            renderItem={({ item, index }) => (
              <Pressable
                style={[
                  styles.mediaItem,
                  selectedIndex === index && styles.mediaItemSelected,
                ]}
                onPress={() => setSelectedIndex(selectedIndex === index ? null : index)}
              >
                {/* Placeholder for image/video */}
                <View
                  style={[
                    styles.mediaPlaceholder,
                    selectedIndex === index && styles.mediaPlaceholderActive,
                  ]}
                />

                {selectedIndex === index && onDelete && (
                  <Pressable
                    style={styles.deleteOverlay}
                    onPress={() => handleDeleteMedia(index)}
                  >
                    <TrashIcon size={20} color="white" weight="fill" />
                  </Pressable>
                )}

                <Text style={styles.mediaType}>
                  {item.type === 'image' ? '🖼️' : '🎬'}
                </Text>
              </Pressable>
            )}
          />

          {selectedIndex !== null && (
            <View style={styles.selectedInfo}>
              <Text style={styles.selectedLabel}>
                {media[selectedIndex]?.type === 'image' ? 'Image' : 'Video'}
              </Text>
              {onDelete && (
                <Pressable
                  style={styles.deleteButton}
                  onPress={() => handleDeleteMedia(selectedIndex)}
                >
                  <TrashIcon size={16} color={colors.danger} />
                  <Text style={styles.deleteButtonText}>Delete</Text>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  emptyState: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  emptyButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.accentMuted,
    borderRadius: radius.md,
  },
  emptyButtonText: {
    fontSize: 12,
    color: colors.accent,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  mediaItem: {
    position: 'relative',
    width: 80,
    height: 80,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    overflow: 'hidden',
  },
  mediaItemSelected: {
    borderColor: colors.accent,
    borderWidth: 2,
  },
  mediaPlaceholder: {
    flex: 1,
    backgroundColor: colors.inset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaPlaceholderActive: {
    backgroundColor: colors.accentMuted,
  },
  mediaType: {
    position: 'absolute',
    bottom: spacing.xs,
    right: spacing.xs,
    fontSize: 16,
  },
  deleteOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.inset,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderRadius: radius.md,
  },
  selectedLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  deleteButtonText: {
    fontSize: 12,
    color: colors.danger,
    fontWeight: '600',
  },
});
