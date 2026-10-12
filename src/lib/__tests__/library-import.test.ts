import {
  nameKey, planLibraryImport, planLibraryRetirement, type PhoneFood,
} from '../library-import';

const NOTHING = { foodNames: [], exerciseNames: [], fieldNames: [], groupNames: [] };

describe('nameKey', () => {
  it('ignores case, outer spaces and repeated inner spaces', () => {
    expect(nameKey('  Chicken   BREAST ')).toBe('chicken breast');
  });
});

describe('planLibraryImport', () => {
  it('adds the whole library to a phone that has none of it', () => {
    const plan = planLibraryImport({
      foodNames: ['Banana', 'Oats'],
      exercises: [{ name: 'Push-Up', group: 'Chest' }],
      fieldNames: ['Kcal', 'Fiber'],
      existing: NOTHING,
    });

    expect(plan.foodIndexes).toEqual([0, 1]);
    expect(plan.exerciseIndexes).toEqual([0]);
    expect(plan.fields).toEqual(['Kcal', 'Fiber']);
    expect(plan.groups).toEqual(['Chest']);
  });

  it('never adds a food the phone already has, whatever its case or spacing', () => {
    const plan = planLibraryImport({
      foodNames: ['Banana', 'Chicken breast', 'Oats'],
      exercises: [],
      fieldNames: [],
      existing: { ...NOTHING, foodNames: ['  chicken BREAST '] },
    });

    expect(plan.foodIndexes).toEqual([0, 2]);
  });

  it('keeps the first of a name the library lists twice', () => {
    const plan = planLibraryImport({
      foodNames: ['Banana', 'banana', 'Oats'],
      exercises: [],
      fieldNames: [],
      existing: NOTHING,
    });

    expect(plan.foodIndexes).toEqual([0, 2]);
  });

  it('creates only the fields the phone is missing, in library order', () => {
    const plan = planLibraryImport({
      foodNames: [],
      exercises: [],
      fieldNames: ['Kcal', 'Protein', 'Fiber', 'Sugar'],
      existing: { ...NOTHING, fieldNames: ['kcal', 'PROTEIN'] },
    });

    expect(plan.fields).toEqual(['Fiber', 'Sugar']);
  });

  it('never adds an exercise the phone already has', () => {
    const plan = planLibraryImport({
      foodNames: [],
      exercises: [
        { name: 'Push-Up', group: 'Chest' },
        { name: 'Pull-Up', group: 'Back' },
      ],
      fieldNames: [],
      existing: { ...NOTHING, exerciseNames: ['pull-up'], groupNames: ['Chest', 'Back'] },
    });

    expect(plan.exerciseIndexes).toEqual([0]);
  });

  it('creates a missing group once, and only for exercises it is adding', () => {
    const plan = planLibraryImport({
      foodNames: [],
      exercises: [
        { name: 'Calf Raise', group: 'Calves' },
        { name: 'Seated Calf Raise', group: 'calves' },
        { name: 'Neck Curl', group: 'Neck' },
      ],
      fieldNames: [],
      // Neck Curl is already there, so the phone must not gain a "Neck" group
      // that nothing in the import puts anything into.
      existing: { ...NOTHING, exerciseNames: ['Neck Curl'] },
    });

    expect(plan.exerciseIndexes).toEqual([0, 1]);
    expect(plan.groups).toEqual(['Calves']);
  });

  it('matches existing groups by name, ignoring case', () => {
    const plan = planLibraryImport({
      foodNames: [],
      exercises: [{ name: 'Dips', group: 'Triceps' }],
      fieldNames: [],
      existing: { ...NOTHING, groupNames: ['TRICEPS'] },
    });

    expect(plan.groups).toEqual([]);
  });
});

/**
 * Taking back an old library. Wrong one way leaves foods nobody wanted; wrong
 * the other way deletes one somebody ate — so these pin every reason to keep.
 */
describe('planLibraryRetirement', () => {
  /** The moment the old library was imported, its foods a millisecond apart. */
  const IMPORTED = Date.parse('2026-10-07T09:00:00.000Z');
  const at = (ms: number) => new Date(ms).toISOString();

  function imported(id: string, name: string, order: number): PhoneFood {
    const stamp = at(IMPORTED + order);
    return { id, name, createdAt: stamp, updatedAt: stamp, imageUri: null };
  }

  const previousNames = ['Banana', 'Queso añejo cheese', 'Skim milk', 'Oats'];
  const library = [
    imported('banana', 'Banana', 0),
    imported('queso', 'Queso añejo cheese', 1),
    imported('skim', 'Skim milk', 2),
    imported('oats', 'Oats', 3),
  ];
  const plan = (foods: PhoneFood[], keep: string[] = []) =>
    planLibraryRetirement({ previousNames, foods, keepIds: new Set(keep) }).sort();

  it('takes back every food the import wrote that nobody used', () => {
    expect(plan(library)).toEqual(['banana', 'oats', 'queso', 'skim']);
  });

  it('keeps a food logged in a meal, in a saved meal, or pinned', () => {
    expect(plan(library, ['banana', 'oats'])).toEqual(['queso', 'skim']);
  });

  it('keeps a food changed since it was imported', () => {
    const edited = { ...imported('skim', 'Skim milk', 2), updatedAt: at(IMPORTED + 86_400_000) };
    expect(plan([...library.filter((food) => food.id !== 'skim'), edited]))
      .toEqual(['banana', 'oats', 'queso']);
  });

  it('keeps a food given a photo', () => {
    const photo = { ...imported('queso', 'Queso añejo cheese', 1), imageUri: 'queso.jpg' };
    expect(plan([...library.filter((food) => food.id !== 'queso'), photo]))
      .toEqual(['banana', 'oats', 'skim']);
  });

  it("keeps the person's own food that happens to have a library name", () => {
    // Made a week before the library arrived, so the import skipped that name.
    const stamp = at(IMPORTED - 7 * 86_400_000);
    const own: PhoneFood = { id: 'my-banana', name: 'banana', createdAt: stamp, updatedAt: stamp, imageUri: null };
    expect(plan([own, ...library.slice(1)])).toEqual(['oats', 'queso', 'skim']);
  });

  it('never touches a food the old library did not ship', () => {
    const stamp = at(IMPORTED + 1);
    const other: PhoneFood = { id: 'kesra', name: 'Kesra', createdAt: stamp, updatedAt: stamp, imageUri: null };
    expect(plan([other, ...library])).not.toContain('kesra');
  });

  it('matches names whatever their case or spacing', () => {
    const shouting = { ...imported('oats', '  OATS ', 3) };
    expect(plan([shouting])).toEqual(['oats']);
  });

  it('takes nothing back from a phone that never had the old library', () => {
    expect(plan([])).toEqual([]);
  });
});
