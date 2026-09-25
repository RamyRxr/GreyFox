-- Cardio learns what kind of movement each activity is, and each GPS fix
-- learns when it happened in moving time.
--
-- ## Three columns, all additive
--
-- `cardio_types.kind` says which calorie model an activity follows: walking,
-- running, running on rough ground ('trail'), or cycling. A type is named by
-- the user, so the name cannot carry this; a ride scored as a run is exactly
-- the error the old flat `km × 62` formula made.
--
-- `cardio_track_points.moving_seconds` is the moving time at each fix, pauses
-- excluded. `recorded_at` is wall-clock time, and a gap between fixes does not
-- say whether it was a pause — with a 5 m distance filter, standing still
-- produces no fixes either. Null on points saved before this migration; the
-- charts fall back to their wall-clock offset.
--
-- `cardio_track_points.segment` numbers the stretches of a recording: 0, then
-- +1 after every resume. A route is drawn one line per segment, so a pause is
-- never a straight line across the map, and distance is never measured across
-- one.
--
-- ## Then two data steps, hand-written below the generated ALTERs
--
-- 1. **Existing types get a kind from their name.** Cycling is matched first so
--    "Mountain bike" is a ride rather than rough ground; then rough ground
--    (trail, hike, sand, beach, mountain); then running. Anything unmatched
--    keeps the column default, 'walking' — the lowest estimate, and Settings can
--    change it.
--
-- 2. **The four default activities are added where missing.** Only on an
--    install that has already been seeded: on a fresh install this migration
--    runs *before* the first-run seed, and the seed creates the same four
--    itself. Inserting them here too would give a fresh install eight. A kind
--    the user already has is skipped — a "Ride Bike" made by hand is Cycling —
--    and Walking is matched by name rather than kind, because 'walking' is also
--    the fallback for things like Swimming that are not walking at all.
--
-- The two seeded types, Walking and Running, were created without a
-- description; they get the same one a fresh install gives them, so both kinds
-- of install read the same in the type picker.
--
-- IDs are version 4 UUIDs assembled from `randomblob`, as in `0009`.

ALTER TABLE `cardio_track_points` ADD `moving_seconds` real;--> statement-breakpoint
ALTER TABLE `cardio_track_points` ADD `segment` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `cardio_types` ADD `kind` text DEFAULT 'walking' NOT NULL;--> statement-breakpoint
UPDATE `cardio_types`
SET `kind` = 'cycling', `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE lower(`name`) LIKE '%cycl%'
	OR lower(`name`) LIKE '%bike%'
	OR lower(`name`) LIKE '%ride%'
	OR lower(`name`) LIKE '%riding%';--> statement-breakpoint
UPDATE `cardio_types`
SET `kind` = 'trail', `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE `kind` = 'walking'
	AND (
		lower(`name`) LIKE '%trail%'
		OR lower(`name`) LIKE '%hik%'
		OR lower(`name`) LIKE '%sand%'
		OR lower(`name`) LIKE '%beach%'
		OR lower(`name`) LIKE '%mountain%'
	);--> statement-breakpoint
UPDATE `cardio_types`
SET `kind` = 'running', `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE `kind` = 'walking'
	AND (lower(`name`) LIKE '%run%' OR lower(`name`) LIKE '%jog%');--> statement-breakpoint
UPDATE `cardio_types`
SET `description` = 'Easy pace on flat ground', `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE `is_default` = 1 AND `kind` = 'walking' AND `description` IS NULL;--> statement-breakpoint
UPDATE `cardio_types`
SET `description` = 'Road or track, flat ground', `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE `is_default` = 1 AND `kind` = 'running' AND `description` IS NULL;--> statement-breakpoint
INSERT INTO `cardio_types`
	(`id`, `created_at`, `updated_at`, `deleted_at`, `name`, `description`, `is_default`,
	 `weekly_distance_goal_m`, `weekly_session_goal`, `sort_order`, `archived_at`, `kind`)
SELECT
	lower(
		hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
		substr(hex(randomblob(2)), 2) || '-' ||
		substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' ||
		hex(randomblob(6))
	),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL,
	'Walking', 'Easy pace on flat ground', 1, NULL, NULL,
	(SELECT COALESCE(MAX(`sort_order`), -1) + 1 FROM `cardio_types`), NULL, 'walking'
WHERE EXISTS (SELECT 1 FROM `settings` WHERE `seeded_at` IS NOT NULL)
	AND NOT EXISTS (
		SELECT 1 FROM `cardio_types` WHERE `deleted_at` IS NULL AND lower(`name`) LIKE '%walk%'
	);--> statement-breakpoint
INSERT INTO `cardio_types`
	(`id`, `created_at`, `updated_at`, `deleted_at`, `name`, `description`, `is_default`,
	 `weekly_distance_goal_m`, `weekly_session_goal`, `sort_order`, `archived_at`, `kind`)
SELECT
	lower(
		hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
		substr(hex(randomblob(2)), 2) || '-' ||
		substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' ||
		hex(randomblob(6))
	),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL,
	'Running', 'Road or track, flat ground', 1, NULL, NULL,
	(SELECT COALESCE(MAX(`sort_order`), -1) + 1 FROM `cardio_types`), NULL, 'running'
WHERE EXISTS (SELECT 1 FROM `settings` WHERE `seeded_at` IS NOT NULL)
	AND NOT EXISTS (
		SELECT 1 FROM `cardio_types` WHERE `deleted_at` IS NULL AND `kind` = 'running'
	);--> statement-breakpoint
INSERT INTO `cardio_types`
	(`id`, `created_at`, `updated_at`, `deleted_at`, `name`, `description`, `is_default`,
	 `weekly_distance_goal_m`, `weekly_session_goal`, `sort_order`, `archived_at`, `kind`)
SELECT
	lower(
		hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
		substr(hex(randomblob(2)), 2) || '-' ||
		substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' ||
		hex(randomblob(6))
	),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL,
	'Trail running', 'Rough ground: forest, rocks, sand, hills', 1, NULL, NULL,
	(SELECT COALESCE(MAX(`sort_order`), -1) + 1 FROM `cardio_types`), NULL, 'trail'
WHERE EXISTS (SELECT 1 FROM `settings` WHERE `seeded_at` IS NOT NULL)
	AND NOT EXISTS (
		SELECT 1 FROM `cardio_types` WHERE `deleted_at` IS NULL AND `kind` = 'trail'
	);--> statement-breakpoint
INSERT INTO `cardio_types`
	(`id`, `created_at`, `updated_at`, `deleted_at`, `name`, `description`, `is_default`,
	 `weekly_distance_goal_m`, `weekly_session_goal`, `sort_order`, `archived_at`, `kind`)
SELECT
	lower(
		hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
		substr(hex(randomblob(2)), 2) || '-' ||
		substr('89ab', 1 + (abs(random()) % 4), 1) || substr(hex(randomblob(2)), 2) || '-' ||
		hex(randomblob(6))
	),
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), NULL,
	'Cycling', 'Bike rides, road or path', 1, NULL, NULL,
	(SELECT COALESCE(MAX(`sort_order`), -1) + 1 FROM `cardio_types`), NULL, 'cycling'
WHERE EXISTS (SELECT 1 FROM `settings` WHERE `seeded_at` IS NOT NULL)
	AND NOT EXISTS (
		SELECT 1 FROM `cardio_types` WHERE `deleted_at` IS NULL AND `kind` = 'cycling'
	);
