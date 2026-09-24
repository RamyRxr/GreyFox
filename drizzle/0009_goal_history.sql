-- A goal stops being one number and becomes a history.
--
-- Until now a goal was a column on its category — `target_hours_per_day`, or
-- `daily_target` on a nutrition field — and saving a new goal overwrote it.
-- Lowering Sleep from 8 h to 7 h on the 20th therefore rewrote every day before
-- the 20th too: the 8 was destroyed, and there was nothing left for a past day
-- to be measured against.
--
-- From here each change is a row: "from `effective_from` on, the goal is
-- `value`". The goal for any day is the latest row on or before it, so a new
-- goal can only ever reach forwards. See `src/lib/target-history.ts`.
--
-- ## What this migration carries over, and what it cannot
--
-- Every goal that is set today becomes one row starting at `0000-01-01` —
-- `SINCE_ALWAYS` in the code. That keeps every past day reading exactly what it
-- reads now. Earlier goals are gone: they were overwritten in place, and no
-- record of them exists to recover. History starts accumulating from here.
--
-- A category with no goal gets no row. No row and a null row mean the same
-- thing, and writing thousands of rows that say "nothing" helps no one.
--
-- ## Order matters
--
-- The copy has to run after the tables exist and before the columns are
-- dropped. Drizzle generated the create and the drop; the two INSERTs between
-- them are hand-written, because a generator can see that a column went away
-- but not that its values were supposed to go somewhere.
--
-- IDs are generated here as version 4 UUIDs, to match every other row in the
-- schema. SQLite has no UUID function, so one is assembled from `randomblob`:
-- 8-4-4-4-12 hex digits, the version nibble fixed at 4 and the variant nibble
-- drawn from 8, 9, a or b.

CREATE TABLE `hour_category_targets` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`category_id` text NOT NULL,
	`effective_from` text NOT NULL,
	`value` real,
	FOREIGN KEY (`category_id`) REFERENCES `hour_categories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_hour_category_targets_category_from` ON `hour_category_targets` (`category_id`,`effective_from`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `nutrition_field_targets` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`field_id` text NOT NULL,
	`effective_from` text NOT NULL,
	`value` real,
	FOREIGN KEY (`field_id`) REFERENCES `nutrition_fields`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_nutrition_field_targets_field_from` ON `nutrition_field_targets` (`field_id`,`effective_from`) WHERE deleted_at IS NULL;--> statement-breakpoint
INSERT INTO `hour_category_targets`
	(`id`, `created_at`, `updated_at`, `deleted_at`, `category_id`, `effective_from`, `value`)
SELECT
	lower(
		hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
		substr(hex(randomblob(2)), 2) || '-' ||
		substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' ||
		hex(randomblob(6))
	),
	`updated_at`,
	`updated_at`,
	NULL,
	`id`,
	'0000-01-01',
	`target_hours_per_day`
FROM `hour_categories`
WHERE `target_hours_per_day` IS NOT NULL;--> statement-breakpoint
INSERT INTO `nutrition_field_targets`
	(`id`, `created_at`, `updated_at`, `deleted_at`, `field_id`, `effective_from`, `value`)
SELECT
	lower(
		hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
		substr(hex(randomblob(2)), 2) || '-' ||
		substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' ||
		hex(randomblob(6))
	),
	`updated_at`,
	`updated_at`,
	NULL,
	`id`,
	'0000-01-01',
	`daily_target`
FROM `nutrition_fields`
WHERE `daily_target` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `hour_categories` DROP COLUMN `target_hours_per_day`;--> statement-breakpoint
ALTER TABLE `nutrition_fields` DROP COLUMN `daily_target`;
