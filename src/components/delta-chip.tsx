import { StyleSheet, Text, View } from 'react-native';
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from 'phosphor-react-native';

import { delta, isImprovement, type Polarity } from '@/lib';
import { colors, radius, typography } from '@/theme';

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
  const result = delta(current, previous);
  const good = isImprovement(result.direction, polarity);

  const tint = good === null ? colors.textMuted : good ? colors.accent : colors.warm;
  const Icon = result.direction === 'up'
    ? ArrowUpIcon
    : result.direction === 'down'
      ? ArrowDownIcon
      : MinusIcon;

  const amount = percent && result.percent !== null
    ? `${Math.abs(result.percent).toFixed(0)}%`
    : `${round(result.amount)}${unit ? ` ${unit}` : ''}`;

  return (
    <View style={[styles.chip, { borderColor: tint + '55' }]}>
      <Icon size={10} color={tint} weight="bold" />
      <Text style={[styles.label, { color: tint }]}>
        {result.direction === 'flat' ? 'no change' : amount}
      </Text>
    </View>
  );
}

function round(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  label: { ...typography.caption, fontSize: 10, fontWeight: '600' },
});
