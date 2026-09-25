/**
 * The widths of a split bar's parts — the 24-hour bar on Today and in
 * Settings, and the per-unit nutrition bars.
 *
 * ## Why the widths are decided here and not left to the renderer
 *
 * Colour drew outside the bar in two ways, and both were layout trusting the
 * renderer to tidy up after it:
 *
 * 1. **Parts that added up past the track.** Targets can total more than a
 *    24-hour day, and each part's width was its share of 24, so the last one
 *    ran off the end and relied on the track's clip to hide it.
 * 2. **Square outer corners** on the first and last parts, relied on the
 *    track's rounded clip to look rounded — and Android does not reliably clip
 *    animated children to a rounded parent.
 *
 * So the parts are clamped here to fit, and `full` says whether the last one
 * reaches the right end — the one case where it must carry the round end
 * itself. With both, the bar draws nothing outside its track whether or not
 * the clip happens.
 */

export interface SplitPart {
  /** Position in the input, so the caller can find the colour and label. */
  index: number;
  /** Share of the track, 0–1. The shares never add up past 1. */
  fraction: number;
}

export interface Split {
  parts: SplitPart[];
  /** True when the parts fill the track, so the last one ends at its right edge. */
  full: boolean;
}

/** How close to the end counts as reaching it — floating-point sums of shares are not exact. */
const FULL_EPSILON = 1e-9;

export function splitParts(values: readonly number[], total: number): Split {
  if (!Number.isFinite(total) || total <= 0) return { parts: [], full: false };

  const parts: SplitPart[] = [];
  let used = 0;

  values.forEach((value, index) => {
    if (!Number.isFinite(value) || value <= 0) return;
    const room = Math.max(0, 1 - used);
    const fraction = Math.min(value / total, room);
    if (fraction <= 0) return;
    parts.push({ index, fraction });
    used += fraction;
  });

  return { parts, full: used >= 1 - FULL_EPSILON };
}
