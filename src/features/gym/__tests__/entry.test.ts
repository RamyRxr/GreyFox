import { summariseEntry, toWorkoutSets } from '../entry';
import { fr } from '@/i18n/fr';
import type { WorkoutEntry } from '@/types';

/**
 * What a half-typed entry means once it stops being text.
 *
 * `toWorkoutSets` is the only crossing between the store's strings and the
 * numbers everything else reads, so the numbering it assigns is what the
 * finished rows are written with. Getting a set number wrong here does not
 * throw — it banks a dropped set as two sets, permanently, in a database with
 * no reset.
 */

const entry = (sets: { reps: string; weightKg: string }[][]): WorkoutEntry => ({
  exerciseId: 'ex1',
  sets: sets.map((parts) => ({ parts })),
  note: '',
  done: false,
});

describe('toWorkoutSets', () => {
  it('numbers a plain session one part per set', () => {
    const rows = toWorkoutSets(entry([
      [{ reps: '8', weightKg: '60' }],
      [{ reps: '8', weightKg: '60' }],
    ]));

    expect(rows.map((row) => [row.setNumber, row.partNumber]))
      .toEqual([[1, 1], [2, 1]]);
  });

  it('keeps a drop inside its own set', () => {
    const rows = toWorkoutSets(entry([
      [{ reps: '8', weightKg: '14' }, { reps: '4', weightKg: '12' }],
      [{ reps: '8', weightKg: '14' }],
    ]));

    expect(rows.map((row) => [row.setNumber, row.partNumber]))
      .toEqual([[1, 1], [1, 2], [2, 1]]);
    expect(rows.map((row) => row.weightKg)).toEqual([14, 12, 14]);
  });

  it('drops a part with no reps, and does not leave a hole in the set', () => {
    const rows = toWorkoutSets(entry([
      [{ reps: '8', weightKg: '14' }, { reps: '', weightKg: '12' }, { reps: '4', weightKg: '10' }],
    ]));

    expect(rows.map((row) => row.partNumber)).toEqual([1, 2]);
    expect(rows.map((row) => row.weightKg)).toEqual([14, 10]);
  });

  it('does not let an untouched set consume a set number', () => {
    // Set two is still blank. What was typed into set three is set two.
    const rows = toWorkoutSets(entry([
      [{ reps: '8', weightKg: '60' }],
      [{ reps: '', weightKg: '' }],
      [{ reps: '6', weightKg: '60' }],
    ]));

    expect(rows.map((row) => row.setNumber)).toEqual([1, 2]);
  });

  it('keeps reps with no weight — that is a bodyweight set, not a blank one', () => {
    const rows = toWorkoutSets(entry([[{ reps: '12', weightKg: '' }]]));

    expect(rows).toHaveLength(1);
    expect(rows[0].weightKg).toBe(0);
  });

  it('is empty for no entry', () => {
    expect(toWorkoutSets(undefined)).toEqual([]);
  });
});

describe('summariseEntry', () => {
  it('separates sets with a slash and drops with a plus', () => {
    const summary = summariseEntry(
      entry([
        [{ reps: '8', weightKg: '14' }, { reps: '4', weightKg: '12' }],
        [{ reps: '10', weightKg: '12' }],
      ]),
      'weight_reps',
    );

    // Three rows, two sets. The flat `8/4/10` used to read as three sets.
    expect(summary).toBe('2 sets · 8+4/10 · 14 kg');
  });

  it('reads a plain session exactly as it always did', () => {
    const summary = summariseEntry(
      entry([[{ reps: '8', weightKg: '60' }], [{ reps: '6', weightKg: '60' }]]),
      'weight_reps',
    );

    expect(summary).toBe('2 sets · 8/6 · 60 kg');
  });

  it('says bodyweight rather than a weight of nothing', () => {
    const summary = summariseEntry(entry([[{ reps: '12', weightKg: '' }]]), 'bodyweight');

    expect(summary).toBe('1 set · 12 · bodyweight');
  });

  it('is null when nothing has been typed', () => {
    expect(summariseEntry(entry([[{ reps: '', weightKg: '' }]]), 'weight_reps')).toBeNull();
  });

  it('writes an added load with a plus', () => {
    const summary = summariseEntry(entry([[{ reps: '8', weightKg: '12.5' }]]), 'bodyweight_plus');

    expect(summary).toBe('1 set · 8 · +12.5 kg');
  });
});

describe('summariseEntry in French', () => {
  it('agrees the plural and writes the weight with a decimal comma', () => {
    const summary = summariseEntry(
      entry([
        [{ reps: '8', weightKg: '14.5' }, { reps: '4', weightKg: '12' }],
        [{ reps: '10', weightKg: '12' }],
      ]),
      'weight_reps',
      fr,
    );

    expect(summary).toBe('2 séries · 8+4/10 · 14,5 kg');
  });

  it('keeps one set singular', () => {
    const summary = summariseEntry(entry([[{ reps: '6', weightKg: '60' }]]), 'weight_reps', fr);

    expect(summary).toBe('1 série · 6 · 60 kg');
  });

  it('says poids du corps for a bodyweight set', () => {
    const summary = summariseEntry(entry([[{ reps: '12', weightKg: '' }]]), 'bodyweight', fr);

    expect(summary).toBe('1 série · 12 · poids du corps');
  });

  it('keeps the plus on an added load', () => {
    const summary = summariseEntry(entry([[{ reps: '8', weightKg: '12.5' }]]), 'bodyweight_plus', fr);

    expect(summary).toBe('1 série · 8 · +12,5 kg');
  });
});
