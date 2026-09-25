/**
 * Gym — the durable half.
 *
 * The deepest model in the app: a library, its media and links, templates that
 * group it, and the sessions actually performed. Ten tables.
 *
 * **The workout in progress is not here.** It lives in `stores/workout.ts`,
 * because what it holds is half-typed text — `reps: '8'`, `weightKg: '77.'` —
 * and a half-typed number is not data. It becomes rows at the moment it is
 * finished, which is when `finishWorkout` in `sessions.ts` runs. The cost of
 * that choice is stated there.
 *
 * One file per part, re-exported here so `@/db/repositories/gym` stays the
 * one import: `library` (muscle groups, measurement kinds, exercises),
 * `media`, `templates`, and `sessions` (the workouts actually performed).
 */

export * from './library';
export * from './media';
export * from './templates';
export * from './sessions';
