import { Text, View } from 'react-native';
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from 'phosphor-react-native';

import { delta, isImprovement, type Polarity } from '@/lib';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  current: number;
  previous: number;
  /** Rendered after the number — "kg", "h", "km". */
  unit?: string;
  /** Which direction counts as better. A slower run is not an improvement. */
  polarity?: Polarity;
  /** Show the change as a percentage instead of an absolute amount. */
  percent?: boolean;
}

/**
 * "↑ 2.5 kg" — one shape for every comparison in the app.
 *
 * The app collects a lot of versus-last-time information and previously
 * surfaced it as bespoke copy like "Aug 15 → +2.5 kg" in a couple of places.
 * A single component means Today, the stats screens, the exercise history and
 * the set logger all say it the same way.
 *
 * Colour never carries the meaning alone — the arrow does too — because a
 * red/green-only signal is invisible to a large minority of people.
 */
export function DeltaChip({ current, previous, unit, polarity = 'higher-is-better', percent }: Props) {
  const styles = useStyles();
  const t = useStrings();

  const result = delta(current, previous);
  const good = isImprovement(result.direction, polarity);

  const tint = good === null ? colors.textMuted : good ? colors.accent : colors.warm;
  const Icon = result.direction === 'up'
    ? ArrowUpIcon
    : result.direction === 'down'
      ? ArrowDownIcon
      : MinusIcon;

  const amount = percent && result.percent !== null
    ? t.ui.delta.percent(Math.abs(result.percent))
    : `${t.format.number(result.amount)}${unit ? ` ${unit}` : ''}`;

  return (
    <View style={[styles.chip, { borderColor: tint + '55' }]}>
      <Icon size={10} color={tint} weight="bold" />
      <Text style={[styles.label, { color: tint }]}>
        {result.direction === 'flat' ? t.ui.delta.noChange : amount}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  label: { ...typography.caption, fontSize: 12, fontWeight: '600' },
}));
