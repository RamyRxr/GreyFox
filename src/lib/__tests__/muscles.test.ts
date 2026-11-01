import { bodyHighlights, MUSCLES, muscleLabel, parseMuscles, storeMuscles } from '../muscles';

/**
 * The body map. Wrong here is silent — a squat that lights up the chest looks
 * like a drawing, not an error — so the placement rule is pinned down.
 */
describe('bodyHighlights', () => {
  it('colours main muscles strong and helpers light', () => {
    expect(bodyHighlights(['pectoralis_major'], ['triceps_brachii'])).toEqual(
      expect.arrayContaining([
        { region: 'chest', intensity: 2 },
        { region: 'triceps', intensity: 1 },
      ]),
    );
  });

  it('colours a region once, as main when a main muscle and a helper share it', () => {
    // Front delts work hard, side delts help — both are "deltoids" on the map.
    const highlights = bodyHighlights(['anterior_deltoid'], ['lateral_deltoid', 'triceps_brachii']);
    expect(highlights.filter((highlight) => highlight.region === 'deltoids'))
      .toEqual([{ region: 'deltoids', intensity: 2 }]);
  });

  it('places the muscles the map does not draw on their nearest region', () => {
    expect(bodyHighlights(['hip_flexors'], [])).toEqual([{ region: 'quadriceps', intensity: 2 }]);
    expect(bodyHighlights(['serratus_anterior'], [])).toEqual([{ region: 'obliques', intensity: 2 }]);
    expect(bodyHighlights(['abductors'], [])).toEqual([{ region: 'gluteal', intensity: 2 }]);
  });

  it('leaves a muscle it does not know off the map rather than guessing', () => {
    expect(bodyHighlights(['made_up_muscle'], [])).toEqual([]);
  });

  it('draws nothing for an exercise with no muscles', () => {
    expect(bodyHighlights([], [])).toEqual([]);
  });
});

describe('muscleLabel', () => {
  it('uses the name a lifter uses', () => {
    expect(muscleLabel('pectoralis_major')).toBe('Chest');
    expect(muscleLabel('latissimus_dorsi')).toBe('Lats');
  });

  it('reads an unknown slug rather than showing it raw', () => {
    expect(muscleLabel('some_new_muscle')).toBe('some new muscle');
    expect(muscleLabel('some_new_muscle', 'fr')).toBe('some new muscle');
  });

  it('names a muscle in French when asked, and in English by default', () => {
    expect(muscleLabel('pectoralis_major', 'fr')).toBe('Pectoraux');
    expect(muscleLabel('latissimus_dorsi', 'fr')).toBe('Dorsaux');
    expect(muscleLabel('pectoralis_major', 'en')).toBe('Chest');
    expect(muscleLabel('pectoralis_major')).toBe('Chest');
  });

  it('knows a name in both languages and a region for every muscle it lists', () => {
    for (const muscle of Object.values(MUSCLES)) {
      expect(muscle.label.trim()).not.toBe('');
      expect(muscle.labelFr.trim()).not.toBe('');
      expect(muscle.region.trim()).not.toBe('');
    }
  });
});

describe('parseMuscles and storeMuscles', () => {
  it('round-trips a list through the stored text', () => {
    const muscles = ['gluteus_maximus', 'quadriceps'];
    expect(storeMuscles(muscles)).toBe('gluteus_maximus,quadriceps');
    expect(parseMuscles(storeMuscles(muscles))).toEqual(muscles);
  });

  it('stores no muscles as null, and reads null or blanks as none', () => {
    expect(storeMuscles([])).toBeNull();
    expect(parseMuscles(null)).toEqual([]);
    expect(parseMuscles(' , ')).toEqual([]);
  });
});
