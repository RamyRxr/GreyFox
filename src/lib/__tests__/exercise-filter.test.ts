import { ALL_GROUPS, effectiveGroup, filterByGroup, groupsWithExercises } from '../exercise-filter';

const chest = { id: 'chest', name: 'Chest' };
const back = { id: 'back', name: 'Back' };
const legs = { id: 'legs', name: 'Legs' };
/* The user's own order: Legs first, as arranged in Gym settings. */
const groups = [legs, chest, back];

const exercises = [
  { id: 'bench', muscleGroupId: 'chest' },
  { id: 'squat', muscleGroupId: 'legs' },
  { id: 'fly', muscleGroupId: 'chest' },
];

describe('groupsWithExercises', () => {
  test('offers only the groups that have something to show', () => {
    expect(groupsWithExercises(groups, exercises).map((g) => g.id)).toEqual(['legs', 'chest']);
  });

  test("keeps the groups' own order rather than the exercises'", () => {
    const reversed = [...exercises].reverse();
    expect(groupsWithExercises(groups, reversed).map((g) => g.id)).toEqual(['legs', 'chest']);
  });

  test('offers nothing when there is nothing to pick', () => {
    expect(groupsWithExercises(groups, [])).toEqual([]);
  });
});

describe('effectiveGroup', () => {
  const offered = groupsWithExercises(groups, exercises);

  test('keeps a group that is still offered', () => {
    expect(effectiveGroup('chest', offered)).toBe('chest');
  });

  test('falls back to all when the chosen group ran dry', () => {
    expect(effectiveGroup('back', offered)).toBe(ALL_GROUPS);
  });

  test('falls back to all when the chosen group no longer exists', () => {
    expect(effectiveGroup('deleted-group', offered)).toBe(ALL_GROUPS);
  });

  test('leaves all as all', () => {
    expect(effectiveGroup(ALL_GROUPS, offered)).toBe(ALL_GROUPS);
  });
});

describe('filterByGroup', () => {
  test('keeps only that group, in the order given', () => {
    expect(filterByGroup(exercises, 'chest').map((e) => e.id)).toEqual(['bench', 'fly']);
  });

  test('keeps everything for all', () => {
    expect(filterByGroup(exercises, ALL_GROUPS).map((e) => e.id)).toEqual(['bench', 'squat', 'fly']);
  });

  test('returns a new list rather than the one it was given', () => {
    expect(filterByGroup(exercises, ALL_GROUPS)).not.toBe(exercises);
  });
});
