/**
 * The muscles an exercise works: their names, and where each sits on the
 * "Muscles worked" body map.
 *
 * Muscles are stored as anatomical slugs (`pectoralis_major`), the same 31 the
 * starting library uses. The body map draws coarser regions — one "deltoids"
 * for three heads of the shoulder — so each slug is placed on the region it
 * belongs to. A slug this file does not know is left off the map rather than
 * guessed at; `library-data.test.ts` fails if the library ever ships one.
 */

import type { Language } from '@/types';

/** The regions the body map can colour in. */
export type BodyRegion =
  | 'abs' | 'adductors' | 'biceps' | 'calves' | 'chest' | 'deltoids' | 'forearm'
  | 'gluteal' | 'hamstring' | 'lower-back' | 'neck' | 'obliques' | 'quadriceps'
  | 'tibialis' | 'trapezius' | 'triceps' | 'upper-back';

interface Muscle {
  /** What a lifter calls it. */
  label: string;
  /** What a French-speaking lifter calls it. */
  labelFr: string;
  /** Where it is coloured in on the body map. */
  region: BodyRegion;
}

/*
  Three are placed on the nearest region the map has, because it does not
  draw them: the hip flexors sit at the top of the thigh (quadriceps), the
  serratus on the side of the ribs (obliques), and the abductors — the outer
  hip — are the gluteus medius and its neighbours (gluteal).
*/
export const MUSCLES: Readonly<Record<string, Muscle>> = {
  abductors: { label: 'Outer hips', labelFr: 'Abducteurs', region: 'gluteal' },
  adductors: { label: 'Inner thighs', labelFr: 'Adducteurs', region: 'adductors' },
  anterior_deltoid: { label: 'Front delts', labelFr: 'Deltoïdes antérieurs', region: 'deltoids' },
  biceps_brachii: { label: 'Biceps', labelFr: 'Biceps', region: 'biceps' },
  brachialis: { label: 'Brachialis', labelFr: 'Brachial', region: 'biceps' },
  brachioradialis: { label: 'Brachioradialis', labelFr: 'Brachio-radial', region: 'forearm' },
  erector_spinae: { label: 'Lower back', labelFr: 'Lombaires', region: 'lower-back' },
  forearm_extensors: { label: 'Forearm extensors', labelFr: "Extenseurs de l'avant-bras", region: 'forearm' },
  forearm_flexors: { label: 'Forearm flexors', labelFr: "Fléchisseurs de l'avant-bras", region: 'forearm' },
  forearms: { label: 'Forearms', labelFr: 'Avant-bras', region: 'forearm' },
  gastrocnemius: { label: 'Calves', labelFr: 'Mollets', region: 'calves' },
  gluteus_maximus: { label: 'Glutes', labelFr: 'Fessiers', region: 'gluteal' },
  gluteus_medius: { label: 'Side glutes', labelFr: 'Moyen fessier', region: 'gluteal' },
  hamstrings: { label: 'Hamstrings', labelFr: 'Ischio-jambiers', region: 'hamstring' },
  hip_flexors: { label: 'Hip flexors', labelFr: 'Fléchisseurs de la hanche', region: 'quadriceps' },
  lateral_deltoid: { label: 'Side delts', labelFr: 'Deltoïdes latéraux', region: 'deltoids' },
  latissimus_dorsi: { label: 'Lats', labelFr: 'Dorsaux', region: 'upper-back' },
  obliques: { label: 'Obliques', labelFr: 'Obliques', region: 'obliques' },
  pectoralis_major: { label: 'Chest', labelFr: 'Pectoraux', region: 'chest' },
  posterior_deltoid: { label: 'Rear delts', labelFr: 'Deltoïdes postérieurs', region: 'deltoids' },
  quadratus_lumborum: { label: 'Deep lower back', labelFr: 'Carré des lombes', region: 'lower-back' },
  quadriceps: { label: 'Quads', labelFr: 'Quadriceps', region: 'quadriceps' },
  rectus_abdominis: { label: 'Abs', labelFr: 'Abdos', region: 'abs' },
  rhomboids: { label: 'Rhomboids', labelFr: 'Rhomboïdes', region: 'upper-back' },
  serratus_anterior: { label: 'Serratus', labelFr: 'Dentelé antérieur', region: 'obliques' },
  soleus: { label: 'Soleus', labelFr: 'Soléaire', region: 'calves' },
  supraspinatus: { label: 'Rotator cuff', labelFr: 'Coiffe des rotateurs', region: 'deltoids' },
  tibialis_anterior: { label: 'Shins', labelFr: 'Tibias', region: 'tibialis' },
  transverse_abdominis: { label: 'Deep core', labelFr: 'Transverse', region: 'abs' },
  trapezius: { label: 'Traps', labelFr: 'Trapèzes', region: 'trapezius' },
  triceps_brachii: { label: 'Triceps', labelFr: 'Triceps', region: 'triceps' },
};

/** How strongly a region is coloured: 2 for a main muscle, 1 for a helper. */
export interface RegionHighlight {
  region: BodyRegion;
  intensity: 1 | 2;
}

/**
 * The regions to colour in for an exercise, each once.
 *
 * A region holding both a main muscle and a helper — the front delts working
 * hard while the side delts assist — is coloured as main: the stronger of the
 * two is what the map is there to show.
 */
export function bodyHighlights(
  primary: readonly string[],
  secondary: readonly string[],
): RegionHighlight[] {
  const strength = new Map<BodyRegion, 1 | 2>();
  const mark = (slugs: readonly string[], intensity: 1 | 2) => {
    for (const slug of slugs) {
      const region = MUSCLES[slug]?.region;
      if (region && (strength.get(region) ?? 0) < intensity) strength.set(region, intensity);
    }
  };
  mark(secondary, 1);
  mark(primary, 2);
  return [...strength].map(([region, intensity]) => ({ region, intensity }));
}

/**
 * A muscle's everyday name in the app's language, or the slug made readable
 * if this file has none. English unless told otherwise, so a caller that
 * forgets the language still gets a name rather than nothing.
 */
export function muscleLabel(slug: string, language: Language = 'en'): string {
  const muscle = MUSCLES[slug];
  if (!muscle) return slug.replace(/_/g, ' ');
  return language === 'fr' ? muscle.labelFr : muscle.label;
}

/** Muscles as stored: comma-separated slugs, or `null` for none. */
export function parseMuscles(stored: string | null): string[] {
  if (!stored) return [];
  return stored.split(',').map((slug) => slug.trim()).filter((slug) => slug.length > 0);
}

/** The reverse of `parseMuscles`. */
export function storeMuscles(slugs: readonly string[]): string | null {
  return slugs.length > 0 ? slugs.join(',') : null;
}
