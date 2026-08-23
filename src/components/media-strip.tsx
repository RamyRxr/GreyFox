import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ImageIcon, PlusIcon, VideoCameraIcon } from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  /** Filenames already attached. Empty until the picker is wired up. */
  filenames?: string[];
  onAdd?: () => void;
}

/**
 * Photos and videos for an exercise.
 *
 * Unlimited media per exercise is a locked decision, and the detail screen had
 * nowhere to show any — so the slots exist here even while the picker does
 * not, and say plainly what they are waiting for rather than pretending to
 * work.
 *
 * When it is wired up, files get copied into the app's document directory and
 * only the filename is stored. Never the absolute path: iOS changes the
 * container path between updates, which silently breaks every image.
 */
export function MediaStrip({ filenames = [], onAdd }: Props) {
  const empty = filenames.length === 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {empty ? (
          <>
            <Slot icon={<ImageIcon size={18} color={colors.textMuted} />} label="Photo" />
            <Slot icon={<VideoCameraIcon size={18} color={colors.textMuted} />} label="Video" />
          </>
        ) : (
          filenames.map((name) => (
            <View key={name} style={styles.thumb}>
              <ImageIcon size={18} color={colors.textMuted} />
            </View>
          ))
        )}

        <Pressable
          style={[styles.slot, styles.add]}
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel="Add media"
        >
          <PlusIcon size={18} color={colors.accent} />
          <Text style={styles.addLabel}>Add</Text>
        </Pressable>
      </View>

      <Text style={styles.note}>
        Picking media needs the image picker and file system, which arrive with
        persistence.
      </Text>
    </View>
  );
}

function Slot({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.slot}>
      {icon}
      <Text style={styles.slotLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  slot: {
    flex: 1,
    height: 76,
    borderRadius: radius.xl,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  add: { borderColor: colors.accent + '66', borderStyle: 'solid' },
  addLabel: { ...typography.caption, fontSize: 10, color: colors.accent },
  slotLabel: { ...typography.caption, fontSize: 10, color: colors.textMuted },
  thumb: {
    flex: 1,
    height: 76,
    borderRadius: radius.xl,
    backgroundColor: colors.inset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { ...typography.caption, fontSize: 10, color: colors.textFaint, lineHeight: 14 },
});
