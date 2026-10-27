/**
 * The workout in progress across a change of day, end to end through the store.
 *
 * `lib/workout-day` holds the rules; this checks they are applied: that a
 * session is dated when it starts, that a parked one comes back with its day,
 * and that settling it saves logged sets on their own day — or clears a plan
 * with nothing logged — and leaves today's session alone. A mistake here
 * either carries yesterday into today or files a day's sets under another
 * day, and both are silent.
 *
 * The database is replaced by fakes: what is checked is what the store and
 * the settlement *ask* it to do.
 */

const mockParked: { row: { state: string; updatedAt: string } | null } = { row: null };

jest.mock('@/db/repositories/workout-draft', () => ({
  readDraft: () => mockParked.row,
  writeDraft: jest.fn(),
  clearDraft: jest.fn(),
}));

const mockFinishWorkout = jest.fn();
jest.mock('@/db/repositories/gym', () => ({
  finishWorkout: (input: unknown) => mockFinishWorkout(input),
  templatesQuery: () => ({ all: () => [] }),
  templateExercisesQuery: () => ({ all: () => [] }),
  assembleTemplates: () => [],
}));

jest.mock('@/db/write', () => ({ guard: <T>(fn: T) => fn }));

// eslint-disable-next-line import/first
import { settleWorkoutDay } from '../session';
// eslint-disable-next-line import/first
import { hydrateWorkoutDraft, useWorkoutStore } from '@/stores/workout';
// eslint-disable-next-line import/first
import { localDateKey } from '@/lib';

const store = () => useWorkoutStore.getState();

/** A logged set, as the set logger leaves it. */
const logged = [{ parts: [{ reps: '8', weightKg: '60' }] }];

beforeEach(() => {
  jest.useRealTimers();
  mockFinishWorkout.mockClear();
  mockParked.row = null;
  store().clear();
  useWorkoutStore.setState({ hydrated: true });
});

describe('dating the session', () => {
  test('the first exercise dates the session today', () => {
    store().addExercise('bench');
    expect(store().date).toBe(localDateKey(new Date()));
    expect(store().touchedAt).not.toBeNull();
  });

  test('clearing it takes the date away again', () => {
    store().addExercise('bench');
    store().clear();
    expect(store().date).toBeNull();
    expect(store().touchedAt).toBeNull();
  });

  test('a later change keeps the day it started on', () => {
    useWorkoutStore.setState({
      date: '2026-10-26', touchedAt: '2026-10-26T18:00:00.000Z',
      entries: [{ exerciseId: 'bench', sets: [], note: '', done: false }],
    });
    store().addExercise('row');
    expect(store().date).toBe('2026-10-26');
  });
});

describe('putting a parked session back', () => {
  test('brings back the day it was mockParked with', () => {
    mockParked.row = {
      state: JSON.stringify({
        date: '2026-10-20', touchedAt: '2026-10-20T19:00:00.000Z',
        entries: [{ exerciseId: 'bench', sets: [], note: '', done: false }],
      }),
      updatedAt: '2026-10-20T19:00:00.000Z',
    };
    hydrateWorkoutDraft();
    expect(store().date).toBe('2026-10-20');
  });

  test('dates a draft from an older build by when it was last mockParked', () => {
    const lastParked = new Date(2026, 9, 21, 19);
    mockParked.row = {
      state: JSON.stringify({ entries: [{ exerciseId: 'bench', sets: [], note: '', done: false }] }),
      updatedAt: lastParked.toISOString(),
    };
    hydrateWorkoutDraft();
    expect(store().date).toBe(localDateKey(lastParked));
    expect(store().touchedAt).toBe(lastParked.toISOString());
  });
});

describe('settleWorkoutDay', () => {
  const now = new Date(2026, 9, 27, 9);

  test("clears yesterday's picked exercises when nothing was logged, and saves nothing", () => {
    useWorkoutStore.setState({
      date: '2026-10-26', touchedAt: new Date(2026, 9, 26, 18).toISOString(),
      entries: [{ exerciseId: 'bench', sets: [], note: '', done: false }],
    });
    expect(settleWorkoutDay(now)).toBe('discard');
    expect(store().entries).toEqual([]);
    expect(mockFinishWorkout).not.toHaveBeenCalled();
  });

  test("saves yesterday's logged sets on yesterday, timed to the last change, then clears", () => {
    useWorkoutStore.setState({
      date: '2026-10-26',
      touchedAt: new Date(2026, 9, 26, 19, 10).toISOString(),
      startedAt: new Date(2026, 9, 26, 18).toISOString(),
      entries: [
        { exerciseId: 'bench', sets: logged, note: 'felt strong', done: true },
        { exerciseId: 'row', sets: [], note: '', done: false },
      ],
    });
    expect(settleWorkoutDay(now)).toBe('bank');
    expect(mockFinishWorkout).toHaveBeenCalledTimes(1);
    const saved = mockFinishWorkout.mock.calls[0][0];
    expect(saved.date).toBe('2026-10-26');
    // 18:00 to the last set at 19:10, not to 09:00 the next morning.
    expect(saved.minutes).toBe(70);
    expect(saved.entries[0]).toMatchObject({ exerciseId: 'bench', note: 'felt strong' });
    expect(saved.entries[0].sets).toHaveLength(1);
    expect(store().entries).toEqual([]);
  });

  test("leaves today's session alone", () => {
    useWorkoutStore.setState({
      date: '2026-10-27', touchedAt: new Date(2026, 9, 27, 8).toISOString(),
      entries: [{ exerciseId: 'bench', sets: logged, note: '', done: false }],
    });
    expect(settleWorkoutDay(now)).toBe('keep');
    expect(store().entries).toHaveLength(1);
    expect(mockFinishWorkout).not.toHaveBeenCalled();
  });

  test('keeps the session when saving it fails, rather than losing the sets', () => {
    mockFinishWorkout.mockImplementationOnce(() => { throw new Error('disk full'); });
    useWorkoutStore.setState({
      date: '2026-10-26', touchedAt: new Date(2026, 9, 26, 19).toISOString(),
      entries: [{ exerciseId: 'bench', sets: logged, note: '', done: false }],
    });
    expect(settleWorkoutDay(now)).toBe('keep');
    expect(store().entries).toHaveLength(1);
  });

  test('does nothing before the mockParked session has been put back', () => {
    useWorkoutStore.setState({
      hydrated: false, date: '2026-10-20', touchedAt: new Date(2026, 9, 20, 18).toISOString(),
      entries: [{ exerciseId: 'bench', sets: [], note: '', done: false }],
    });
    expect(settleWorkoutDay(now)).toBe('keep');
  });
});
