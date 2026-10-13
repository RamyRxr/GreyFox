/**
 * The shapes of the starting library, shared by the generated data and the
 * code that imports it.
 *
 * In their own module so `library-data.ts` — which is rewritten by
 * `scripts/make-library.mjs` — imports types from a file a person maintains,
 * rather than the generator having to write them out each time.
 */

/**
 * One food as [name, kcal, protein, carbs, fat, fiber, sugar], per 100 g.
 *
 * A tuple rather than an object: hundreds of these are bundled into the app,
 * and repeating six key names on every one would be most of the file.
 * `null` is "no data", which is stored as no row at all — a different fact
 * from a measured 0.
 */
export type LibraryFood = readonly [
  name: string,
  kcal: number | null,
  protein: number | null,
  carbs: number | null,
  fat: number | null,
  fiber: number | null,
  sugar: number | null,
];

export interface LibraryExercise {
  name: string;
  /** A muscle group by name — matched to the phone's own groups when imported. */
  group: string;
  /** A measurement option id: 'weight_reps', 'bodyweight' or 'bodyweight_plus'. */
  kind: string;
  equipment: string | null;
  /** "How to do it": the summary, the numbered steps, then the form tips, one per line. */
  description: string;
  /**
   * Its pictures, as keys of `LIBRARY_IMAGES`, in the order they show: the
   * start and end of the movement (or a stretch's one pose), then each muscle
   * it works most.
   */
  images: readonly string[];
  /** The muscles it works most and as helpers, as anatomical slugs — see `lib/muscles.ts`. */
  primary: readonly string[];
  secondary: readonly string[];
}

/**
 * The nutrition field each value column belongs to, in column order.
 *
 * Matched to the phone's fields by name, so a field that is already there is
 * used rather than duplicated. The two the app did not always ship — Fiber
 * and Sugar — start hidden from Today: every food carries them, and Today
 * still opens on the four boxes it always had.
 */
export const LIBRARY_FIELDS = [
  { name: 'Kcal', unit: 'kcal', paletteIndex: 0, showOnToday: true },
  { name: 'Protein', unit: 'g', paletteIndex: 1, showOnToday: true },
  { name: 'Carbs', unit: 'g', paletteIndex: 2, showOnToday: true },
  { name: 'Fat', unit: 'g', paletteIndex: 3, showOnToday: true },
  { name: 'Fiber', unit: 'g', paletteIndex: 4, showOnToday: false },
  { name: 'Sugar', unit: 'g', paletteIndex: 5, showOnToday: false },
] as const;
