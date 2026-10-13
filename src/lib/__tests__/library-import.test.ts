import {
  nameKey, planLibraryImport, planLibraryRetirement, type LibraryRow,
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
 * Taking back an old library. Wrong one way leaves rows nobody wanted; wrong
 * the other way deletes one somebody used — so these pin every reason to keep.
 */
describe('planLibraryRetirement', () => {
  /** The moment the old library was imported, its rows a millisecond apart. */
  const IMPORTED = Date.parse('2026-10-07T09:00:00.000Z');
  const at = (ms: number) => new Date(ms).toISOString();

  function imported(id: string, name: string, order: number): LibraryRow {
    const stamp = at(IMPORTED + order);
    return { id, name, createdAt: stamp, updatedAt: stamp, personal: false };
  }

  const previousNames = ['Banana', 'Queso añejo cheese', 'Skim milk', 'Oats'];
  const library = [
    imported('banana', 'Banana', 0),
    imported('queso', 'Queso añejo cheese', 1),
    imported('skim', 'Skim milk', 2),
    imported('oats', 'Oats', 3),
  ];
  const plan = (rows: LibraryRow[], keep: string[] = []) => {
    const result = planLibraryRetirement({ previousNames, rows, keepIds: new Set(keep) });
    return { retire: result.retire.sort(), kept: result.kept.sort() };
  };

  it('takes back every row the import wrote that nobody used', () => {
    expect(plan(library)).toEqual({ retire: ['banana', 'oats', 'queso', 'skim'], kept: [] });
  });

  it('keeps a row that is used or pinned, and says it kept it', () => {
    expect(plan(library, ['banana', 'oats'])).toEqual({ retire: ['queso', 'skim'], kept: ['banana', 'oats'] });
  });

  it('keeps a row changed since it was imported', () => {
    const edited = { ...imported('skim', 'Skim milk', 2), updatedAt: at(IMPORTED + 86_400_000) };
    const result = plan([...library.filter((row) => row.id !== 'skim'), edited]);
    expect(result.retire).toEqual(['banana', 'oats', 'queso']);
    expect(result.kept).toEqual(['skim']);
  });

  it('keeps a row given something personal — a photo, a clip, a link', () => {
    const photo = { ...imported('queso', 'Queso añejo cheese', 1), personal: true };
    const result = plan([...library.filter((row) => row.id !== 'queso'), photo]);
    expect(result.retire).toEqual(['banana', 'oats', 'skim']);
    expect(result.kept).toEqual(['queso']);
  });

  it("leaves the person's own row with a library name alone, in neither list", () => {
    // Made a week before the library arrived, so the import skipped that name.
    const stamp = at(IMPORTED - 7 * 86_400_000);
    const own: LibraryRow = { id: 'my-banana', name: 'banana', createdAt: stamp, updatedAt: stamp, personal: false };
    expect(plan([own, ...library.slice(1)])).toEqual({ retire: ['oats', 'queso', 'skim'], kept: [] });
  });

  it('never touches a row the old library did not ship', () => {
    const stamp = at(IMPORTED + 1);
    const other: LibraryRow = { id: 'kesra', name: 'Kesra', createdAt: stamp, updatedAt: stamp, personal: false };
    const result = plan([other, ...library]);
    expect(result.retire).not.toContain('kesra');
    expect(result.kept).not.toContain('kesra');
  });

  it('matches names whatever their case or spacing', () => {
    expect(plan([imported('oats', '  OATS ', 3)])).toEqual({ retire: ['oats'], kept: [] });
  });

  it('takes nothing back from a phone that never had the old library', () => {
    expect(plan([])).toEqual({ retire: [], kept: [] });
  });
});
