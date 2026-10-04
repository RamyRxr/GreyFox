import { nameKey, planLibraryImport } from '../library-import';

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
