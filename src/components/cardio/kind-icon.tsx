import {
  BicycleIcon, MountainsIcon, PersonSimpleRunIcon, PersonSimpleWalkIcon, type Icon,
} from 'phosphor-react-native';

import type { CardioKind } from '@/types';

/**
 * The icon for an activity, chosen by its **kind** rather than its name.
 *
 * The name is the user's ("Ride Bike", "Sand Beach Running"); the kind is what
 * the app knows about it. Keying the icon on the kind means a custom activity
 * gets the right picture the moment it is given a kind, with nothing to match
 * by spelling.
 */
const ICONS: Record<CardioKind, Icon> = {
  walking: PersonSimpleWalkIcon,
  running: PersonSimpleRunIcon,
  trail: MountainsIcon,
  cycling: BicycleIcon,
};

/** What each kind is called where the kind itself is being chosen. */
export const KIND_LABELS: Record<CardioKind, string> = {
  walking: 'Walking',
  running: 'Running',
  trail: 'Rough ground',
  cycling: 'Cycling',
};

/** One line on what each kind means for the calorie estimate. */
export const KIND_HINTS: Record<CardioKind, string> = {
  walking: 'On foot at a walking pace',
  running: 'Running on a road or track',
  trail: 'On foot over forest, rocks, sand or hills',
  cycling: 'On a bike',
};

interface Props {
  kind: CardioKind;
  size: number;
  color: string;
  weight?: 'regular' | 'bold' | 'fill';
}

export function KindIcon({ kind, size, color, weight = 'regular' }: Props) {
  const Glyph = ICONS[kind] ?? PersonSimpleWalkIcon;
  return <Glyph size={size} color={color} weight={weight} />;
}
