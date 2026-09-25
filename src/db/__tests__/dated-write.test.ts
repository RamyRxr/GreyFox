import { datedWrite, targetWrite, type StoredTargetChange } from '../dated-write';

/**
 * The four cases every per-day value has to get right.
 *
 * Three of them are silent when wrong. Inventing a deletion replays it on
 * another device; inserting beside a tombstone violates the partial unique
 * index only after a value has been cleared and retyped; and skipping the
 * revive leaves a live row the index says cannot exist.
 */
describe('datedWrite', () => {
  test('does nothing when clearing something never written', () => {
    expect(datedWrite(false, false)).toBe('ignore');
  });

  test('soft deletes when clearing something that is there', () => {
    expect(datedWrite(true, false)).toBe('clear');
  });

  test('revives the existing row rather than inserting beside it', () => {
    expect(datedWrite(true, true)).toBe('revive');
  });

  test('inserts the first time a day is written', () => {
    expect(datedWrite(false, true)).toBe('insert');
  });
});

/**
 * A goal set from one day onward. The dates are far in the future so "today
 * or later" holds whenever the suite runs; the past-day refusal uses a date
 * that is always past.
 */
describe('targetWrite', () => {
  const change = (overrides: Partial<StoredTargetChange>): StoredTargetChange => ({
    id: 'row',
    effectiveFrom: '2999-01-01',
    value: 8,
    deletedAt: null,
    ...overrides,
  });

  test('refuses a day that has already passed', () => {
    expect(() => targetWrite([], '2000-01-01', 8)).toThrow('A past day keeps the goal it had');
  });

  test('inserts a new goal on a day with no change', () => {
    expect(targetWrite([change({})], '2999-02-01', 6)).toEqual({ action: 'insert' });
  });

  test('stores nothing when the goal matches the one already in effect', () => {
    expect(targetWrite([change({})], '2999-02-01', 8)).toEqual({ action: 'ignore' });
  });

  test('removes a change that now restates the goal before it', () => {
    const rows = [change({}), change({ id: 'feb', effectiveFrom: '2999-02-01', value: 6 })];
    expect(targetWrite(rows, '2999-02-01', 8)).toEqual({ action: 'clear', rowId: 'feb' });
  });

  test('edits the live row of a day that also holds a tombstone', () => {
    const rows = [
      change({ id: 'old', effectiveFrom: '2999-02-01', value: 5, deletedAt: '2999-01-15T00:00:00Z' }),
      change({ id: 'live', effectiveFrom: '2999-02-01', value: 6 }),
    ];
    expect(targetWrite(rows, '2999-02-01', 7)).toEqual({ action: 'revive', rowId: 'live' });
  });

  test('revives the tombstone rather than inserting beside it', () => {
    const rows = [change({ id: 'gone', effectiveFrom: '2999-02-01', deletedAt: '2999-01-15T00:00:00Z' })];
    expect(targetWrite(rows, '2999-02-01', 7)).toEqual({ action: 'revive', rowId: 'gone' });
  });

  test('a cleared goal is a change too, when there was one before', () => {
    expect(targetWrite([change({})], '2999-02-01', null)).toEqual({ action: 'insert' });
  });
});
