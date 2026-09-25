import { Text, View } from 'react-native';
import { ChartBarIcon } from 'phosphor-react-native';

import { ProgressBar } from '../ui/progress-bar';
import { formatNumber } from '@/lib';
import { colors, makeStyles, spacing, typography } from '@/theme';

/**
 * One target being worked towards.
 *
 * Lived in `activity-rings.tsx` until the rings were taken off Today. The
 * shape outlived the chart that named it, which is the usual reason a type
 * ends up in a file nobody imports any more.
 */
export interface Ring {
  id: string;
  label: string;
  color: string;
  /** What has been logged so far. */
  current: number;
  /** What is being aimed at. A bar is only drawn for a real target. */
  target: number;
  /** Printed after both numbers — "kcal", "g". */
  unit: string;
}

/** Head, gap and track — the height of one bar and its label. */
const ROW_HEIGHT = 30;
const ROW_GAP = spacing.md;

/** The track's thickness. Thin enough to read as a line, thick enough to see a sliver on. */
const BAR_HEIGHT = 8;

/**
 * Room kept for the chart whether or not there is a chart.
 *
 * Three bars' worth. Below that the bars sit centred in it, so one target does
 * not leave the grid underneath pinned to the top of an otherwise empty panel;
 * above it the panel simply grows. Reserving the space is what stops the card
 * changing height every time a target is set.
 */
const ROOM = ROW_HEIGHT * 3 + ROW_GAP * 2;

interface Props {
  rings: Ring[];
  /** A line above the chart saying what it is about. */
  title?: string;
  /** What to say when there is nothing to draw. */
  empty?: string;
}

/**
 * Every target as a bar, read across.
 *
 * This used to be one page of a swipeable deck whose other pages were rings
 * and, for hours, a pie. Both were better looking and worse at the only
 * question this panel asks — "which am I furthest behind on" — because
 * concentric arcs have different circumferences, so two rings at the same
 * fraction look nothing alike and cannot be compared by eye. Every bar here is
 * the same length and starts at the same place, so the comparison is a glance
 * rather than an inference.
 *
 * **One continuous bar, not sixteen ticks** (Ramy's call, 2026-09-25). The
 * ticks drew each reached segment as a coloured layer inside a grey outline
 * and sprang it in with an overshoot, so for part of every fill the colour
 * pushed past the outline it sat in, and at rest a coloured pill sat in a grey
 * frame that did not match it. It read as colour spilling out of the bar.
 *
 * Each target is now the app's plain `ProgressBar`: one rounded track that
 * clips its fill, and a fill that eases into place without overshooting. There
 * is nothing drawn outside the track for any value, including past the target
 * — the fill clamps at full and the figures above say by how much.
 */
export function ProgressBars({ rings, title, empty }: Props) {
  const styles = useStyles();

  return (
    <View style={styles.wrap}>
      {title ? <Text style={styles.title}>{title}</Text> : null}

      <View style={styles.stage}>
        {rings.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <ChartBarIcon size={18} color={colors.textFaint} />
            </View>
            <Text style={styles.emptyText}>
              {empty ?? 'Set a daily target and its progress shows here.'}
            </Text>
          </View>
        ) : (
          rings.map((ring) => {
            const fraction = ring.target > 0 ? ring.current / ring.target : 0;
            const met = fraction >= 1;

            return (
              <View key={ring.id} style={styles.row}>
                <View style={styles.head}>
                  <Text style={styles.name} numberOfLines={1}>{ring.label}</Text>
                  <Text style={[styles.value, met && { color: ring.color }]}>
                    {formatNumber(ring.current)}
                    <Text style={styles.target}>
                      {' / '}{formatNumber(ring.target)} {ring.unit}
                    </Text>
                  </Text>
                </View>

                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel={
                    `${ring.label}, ${formatNumber(ring.current)} of ${formatNumber(ring.target)} ${ring.unit}`
                  }
                  accessibilityValue={{
                    min: 0,
                    max: 100,
                    now: Math.round(Math.min(Math.max(fraction, 0), 1) * 100),
                  }}
                >
                  {/*
                    Clamped inside `ProgressBar`, for the drawing only: over
                    target fills the bar, and the numbers above still say by
                    how much.
                  */}
                  <ProgressBar progress={fraction} color={ring.color} height={BAR_HEIGHT} />
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { paddingVertical: t.spacing.sm, gap: 4 },
  title: {
    ...typography.caption,
    fontSize: 14,
    color: t.colors.textMuted,
    textAlign: 'center',
    paddingTop: 2,
  },
  /*
    The space the chart occupies whether or not it has anything in it.

    Centred, so one bar sits in the middle of the room rather than at the top
    of it and two sit as a pair. Past three the height is the bars' own and
    this stops mattering.
  */
  stage: { minHeight: ROOM, justifyContent: 'center', gap: ROW_GAP },
  /*
    The bar's margin.

    The track ran to the edges of the panel, which left it touching the border
    of the card it sits in. The label above carries the same padding on
    purpose: a name that starts where its track starts reads as belonging to
    it, and it used to start at the panel's edge instead.
  */
  row: { gap: 6, paddingHorizontal: 32 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  name: { flex: 1, ...typography.caption, fontSize: 12, color: t.colors.textSecondary },
  value: {
    ...typography.value,
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  /* The reference, not the reading — see the same pairing on the grid cells. */
  target: { ...typography.caption, fontSize: 12, fontWeight: '400', color: t.colors.textFaint },
  empty: { alignItems: 'center', gap: 7, paddingHorizontal: t.spacing.xxl },
  emptyIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  emptyText: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 17,
  },
}));
