import { Text, View } from 'react-native';
import { LightningIcon, TrophyIcon } from 'phosphor-react-native';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  /** `record` is a personal best; `milestone` is a round number reached. */
  kind?: 'record' | 'milestone';
  /** Milestones not yet reached render as an outline. */
  muted?: boolean;
}

/**
 * The gold half of the colour system.
 *
 * Purple means "active / in progress"; gold means "achieved". Keeping them
 * apart is what stops the accent colour from meaning four different things at
 * once, and it means a PR reads as a reward rather than as another highlight.
 */
export function Badge({ label, kind = 'record', muted }: Props) {
  const styles = useStyles();

  const Icon = kind === 'record' ? LightningIcon : TrophyIcon;
  const tint = muted ? colors.textFaint : colors.gold;

  return (
    <View style={[styles.badge, muted ? styles.muted : styles.earned]}>
      <Icon size={10} color={tint} weight="fill" />
      <Text style={[styles.label, { color: tint }]}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  earned: { backgroundColor: t.colors.goldMuted, borderColor: t.colors.gold + '66' },
  muted: { backgroundColor: 'transparent', borderColor: t.colors.divider },
  label: { ...typography.caption, fontSize: 12, fontWeight: '600' },
}));
