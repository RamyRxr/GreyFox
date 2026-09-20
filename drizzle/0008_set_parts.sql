-- A set stops being one row.
--
-- Dropping the weight without racking the bar — 8 x 14 kg straight into
-- 4 x 12 kg — is one set holding two pieces of work. Logging it as two sets
-- says something else: it claims a rest that never happened, and it makes a
-- five-set session read as ten.
--
-- So `(workout_exercise_id, set_number, part_number)` is what identifies a
-- piece of work now, and rows sharing a `set_number` are one set.
--
-- Additive and irreversible-safe: `part_number` defaults to 1, so every row
-- written before this became part one of its own set and no existing data was
-- touched or rewritten. A phone upgrading from any earlier version replays
-- this and keeps every set it had.
--
-- Nothing that sums needs the column. Volume, top set and total reps read the
-- flat list of rows and stay correct without it. Only counting sets needs the
-- grouping — see `countSets` in `src/features/gym/entry.ts`.

ALTER TABLE `workout_sets` ADD `part_number` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE INDEX `ix_workout_sets_entry` ON `workout_sets` (`workout_exercise_id`,`set_number`,`part_number`);
