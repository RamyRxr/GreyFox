import { datedWrite } from '../dated-write';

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
