-- Every row that points at a named row now carries a copy of that name,
-- so an exported backup reads as "Dev, 3 h" in any SQLite viewer instead of
-- a column of UUIDs.
--
-- A copied value is normally refused in this schema, because it goes stale
-- on the first rename and nothing says so. What makes these safe is that the
-- DATABASE keeps them, not the app:
--
--   * a new row gets its copy the moment it is written  (…_names_insert)
--   * a row pointed at a different parent gets the new name  (…_names_move)
--   * renaming the original rewrites every copy of it  (…_rename)
--
-- The app never writes these columns and never reads them — every screen
-- still reads a name from the row it belongs to. So no code path, today's or
-- one written next year, can forget to keep them in step.
--
-- Two things this migration must never lose, both tested in
-- src/db/__tests__/readable-names-migration.test.ts:
--
--   * One statement per breakpoint. On the phone each chunk goes through
--     prepareSync, which runs the FIRST statement and silently drops the
--     rest; a trigger's BEGIN…END counts as one statement.
--   * The triggers themselves. A later migration that rebuilds one of these
--     tables (drizzle-kit does that to change a column's type) drops its
--     triggers with it, and the copies would stop updating without an error.
--     The test fails if any trigger listed there is missing after the last
--     migration, whichever migration that is.
--
-- Not copied: cardio_track_points (a row per GPS fix — thousands per run —
-- whose session is one lookup away), and tables that point at nothing.

-- 1 · The columns. Nullable: the insert trigger runs after the insert.
ALTER TABLE `cardio_sessions` ADD `cardio_type_name` text;--> statement-breakpoint
ALTER TABLE `exercise_links` ADD `exercise_name` text;--> statement-breakpoint
ALTER TABLE `exercise_media` ADD `exercise_name` text;--> statement-breakpoint
ALTER TABLE `exercises` ADD `muscle_group_name` text;--> statement-breakpoint
ALTER TABLE `exercises` ADD `measurement_name` text;--> statement-breakpoint
ALTER TABLE `food_nutrition` ADD `food_name` text;--> statement-breakpoint
ALTER TABLE `food_nutrition` ADD `field_name` text;--> statement-breakpoint
ALTER TABLE `hour_category_targets` ADD `category_name` text;--> statement-breakpoint
ALTER TABLE `hour_entries` ADD `category_name` text;--> statement-breakpoint
ALTER TABLE `meal_items` ADD `meal_name` text;--> statement-breakpoint
ALTER TABLE `meal_items` ADD `food_name` text;--> statement-breakpoint
ALTER TABLE `meal_values` ADD `meal_name` text;--> statement-breakpoint
ALTER TABLE `meal_values` ADD `field_name` text;--> statement-breakpoint
ALTER TABLE `nutrition_entries` ADD `field_name` text;--> statement-breakpoint
ALTER TABLE `nutrition_field_targets` ADD `field_name` text;--> statement-breakpoint
ALTER TABLE `pins` ADD `item_name` text;--> statement-breakpoint
ALTER TABLE `saved_meal_items` ADD `saved_meal_name` text;--> statement-breakpoint
ALTER TABLE `saved_meal_items` ADD `food_name` text;--> statement-breakpoint
ALTER TABLE `workout_exercises` ADD `exercise_name` text;--> statement-breakpoint
ALTER TABLE `workout_sets` ADD `exercise_name` text;--> statement-breakpoint
ALTER TABLE `workout_template_exercises` ADD `template_name` text;--> statement-breakpoint
ALTER TABLE `workout_template_exercises` ADD `exercise_name` text;--> statement-breakpoint
ALTER TABLE `workouts` ADD `template_name` text;--> statement-breakpoint
-- 2 · Every row that already exists gets its copy now.
UPDATE `hour_entries` SET
    `category_name` = (SELECT `name` FROM `hour_categories` WHERE `id` = `hour_entries`.`category_id`);--> statement-breakpoint
UPDATE `hour_category_targets` SET
    `category_name` = (SELECT `name` FROM `hour_categories` WHERE `id` = `hour_category_targets`.`category_id`);--> statement-breakpoint
UPDATE `nutrition_entries` SET
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = `nutrition_entries`.`field_id`);--> statement-breakpoint
UPDATE `nutrition_field_targets` SET
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = `nutrition_field_targets`.`field_id`);--> statement-breakpoint
UPDATE `food_nutrition` SET
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = `food_nutrition`.`food_id`),
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = `food_nutrition`.`field_id`);--> statement-breakpoint
UPDATE `saved_meal_items` SET
    `saved_meal_name` = (SELECT `name` FROM `saved_meals` WHERE `id` = `saved_meal_items`.`saved_meal_id`),
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = `saved_meal_items`.`food_id`);--> statement-breakpoint
UPDATE `meal_items` SET
    `meal_name` = (SELECT `name` FROM `meals` WHERE `id` = `meal_items`.`meal_id`),
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = `meal_items`.`food_id`);--> statement-breakpoint
UPDATE `meal_values` SET
    `meal_name` = (SELECT `name` FROM `meals` WHERE `id` = `meal_values`.`meal_id`),
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = `meal_values`.`field_id`);--> statement-breakpoint
UPDATE `exercises` SET
    `muscle_group_name` = (SELECT `name` FROM `muscle_groups` WHERE `id` = `exercises`.`muscle_group_id`),
    `measurement_name` = (SELECT `name` FROM `measurement_options` WHERE `id` = `exercises`.`measurement_kind`);--> statement-breakpoint
UPDATE `exercise_links` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = `exercise_links`.`exercise_id`);--> statement-breakpoint
UPDATE `exercise_media` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = `exercise_media`.`exercise_id`);--> statement-breakpoint
UPDATE `workout_template_exercises` SET
    `template_name` = (SELECT `name` FROM `workout_templates` WHERE `id` = `workout_template_exercises`.`template_id`),
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = `workout_template_exercises`.`exercise_id`);--> statement-breakpoint
UPDATE `workouts` SET
    `template_name` = (SELECT `name` FROM `workout_templates` WHERE `id` = `workouts`.`template_id`);--> statement-breakpoint
UPDATE `workout_exercises` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = `workout_exercises`.`exercise_id`);--> statement-breakpoint
UPDATE `cardio_sessions` SET
    `cardio_type_name` = (SELECT `name` FROM `cardio_types` WHERE `id` = `cardio_sessions`.`cardio_type_id`);--> statement-breakpoint
UPDATE `workout_sets` SET
    `exercise_name` = (
    SELECT e.`name` FROM `workout_exercises` we
    JOIN `exercises` e ON e.`id` = we.`exercise_id`
    WHERE we.`id` = `workout_sets`.`workout_exercise_id`
  );--> statement-breakpoint
UPDATE `pins` SET
    `item_name` = CASE `pins`.`kind`
    WHEN 'exercise' THEN (SELECT `name` FROM `exercises` WHERE `id` = `pins`.`item_id`)
    WHEN 'food' THEN (SELECT `name` FROM `foods` WHERE `id` = `pins`.`item_id`)
    WHEN 'savedMeal' THEN (SELECT `name` FROM `saved_meals` WHERE `id` = `pins`.`item_id`)
    WHEN 'template' THEN (SELECT `name` FROM `workout_templates` WHERE `id` = `pins`.`item_id`)
  END;--> statement-breakpoint
-- 3 · A new row gets its copy as it is written.
CREATE TRIGGER `trg_hour_entries_names_insert` AFTER INSERT ON `hour_entries`
BEGIN
  UPDATE `hour_entries` SET
    `category_name` = (SELECT `name` FROM `hour_categories` WHERE `id` = NEW.`category_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_hour_category_targets_names_insert` AFTER INSERT ON `hour_category_targets`
BEGIN
  UPDATE `hour_category_targets` SET
    `category_name` = (SELECT `name` FROM `hour_categories` WHERE `id` = NEW.`category_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_nutrition_entries_names_insert` AFTER INSERT ON `nutrition_entries`
BEGIN
  UPDATE `nutrition_entries` SET
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_nutrition_field_targets_names_insert` AFTER INSERT ON `nutrition_field_targets`
BEGIN
  UPDATE `nutrition_field_targets` SET
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_food_nutrition_names_insert` AFTER INSERT ON `food_nutrition`
BEGIN
  UPDATE `food_nutrition` SET
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = NEW.`food_id`),
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_saved_meal_items_names_insert` AFTER INSERT ON `saved_meal_items`
BEGIN
  UPDATE `saved_meal_items` SET
    `saved_meal_name` = (SELECT `name` FROM `saved_meals` WHERE `id` = NEW.`saved_meal_id`),
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = NEW.`food_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_meal_items_names_insert` AFTER INSERT ON `meal_items`
BEGIN
  UPDATE `meal_items` SET
    `meal_name` = (SELECT `name` FROM `meals` WHERE `id` = NEW.`meal_id`),
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = NEW.`food_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_meal_values_names_insert` AFTER INSERT ON `meal_values`
BEGIN
  UPDATE `meal_values` SET
    `meal_name` = (SELECT `name` FROM `meals` WHERE `id` = NEW.`meal_id`),
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_exercises_names_insert` AFTER INSERT ON `exercises`
BEGIN
  UPDATE `exercises` SET
    `muscle_group_name` = (SELECT `name` FROM `muscle_groups` WHERE `id` = NEW.`muscle_group_id`),
    `measurement_name` = (SELECT `name` FROM `measurement_options` WHERE `id` = NEW.`measurement_kind`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_exercise_links_names_insert` AFTER INSERT ON `exercise_links`
BEGIN
  UPDATE `exercise_links` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_exercise_media_names_insert` AFTER INSERT ON `exercise_media`
BEGIN
  UPDATE `exercise_media` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workout_template_exercises_names_insert` AFTER INSERT ON `workout_template_exercises`
BEGIN
  UPDATE `workout_template_exercises` SET
    `template_name` = (SELECT `name` FROM `workout_templates` WHERE `id` = NEW.`template_id`),
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workouts_names_insert` AFTER INSERT ON `workouts`
BEGIN
  UPDATE `workouts` SET
    `template_name` = (SELECT `name` FROM `workout_templates` WHERE `id` = NEW.`template_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workout_exercises_names_insert` AFTER INSERT ON `workout_exercises`
BEGIN
  UPDATE `workout_exercises` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_cardio_sessions_names_insert` AFTER INSERT ON `cardio_sessions`
BEGIN
  UPDATE `cardio_sessions` SET
    `cardio_type_name` = (SELECT `name` FROM `cardio_types` WHERE `id` = NEW.`cardio_type_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workout_sets_names_insert` AFTER INSERT ON `workout_sets`
BEGIN
  UPDATE `workout_sets` SET
    `exercise_name` = (
    SELECT e.`name` FROM `workout_exercises` we
    JOIN `exercises` e ON e.`id` = we.`exercise_id`
    WHERE we.`id` = NEW.`workout_exercise_id`
  )
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_pins_names_insert` AFTER INSERT ON `pins`
BEGIN
  UPDATE `pins` SET
    `item_name` = CASE NEW.`kind`
    WHEN 'exercise' THEN (SELECT `name` FROM `exercises` WHERE `id` = NEW.`item_id`)
    WHEN 'food' THEN (SELECT `name` FROM `foods` WHERE `id` = NEW.`item_id`)
    WHEN 'savedMeal' THEN (SELECT `name` FROM `saved_meals` WHERE `id` = NEW.`item_id`)
    WHEN 'template' THEN (SELECT `name` FROM `workout_templates` WHERE `id` = NEW.`item_id`)
  END
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
-- 4 · A row pointed at a different parent gets that parent's name.
--     Only when an id really changed, so an update that rewrites every
--     column with the same values does not rewrite the copy too.
CREATE TRIGGER `trg_hour_entries_names_move`
AFTER UPDATE OF `category_id` ON `hour_entries`
WHEN NEW.`category_id` IS NOT OLD.`category_id`
BEGIN
  UPDATE `hour_entries` SET
    `category_name` = (SELECT `name` FROM `hour_categories` WHERE `id` = NEW.`category_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_hour_category_targets_names_move`
AFTER UPDATE OF `category_id` ON `hour_category_targets`
WHEN NEW.`category_id` IS NOT OLD.`category_id`
BEGIN
  UPDATE `hour_category_targets` SET
    `category_name` = (SELECT `name` FROM `hour_categories` WHERE `id` = NEW.`category_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_nutrition_entries_names_move`
AFTER UPDATE OF `field_id` ON `nutrition_entries`
WHEN NEW.`field_id` IS NOT OLD.`field_id`
BEGIN
  UPDATE `nutrition_entries` SET
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_nutrition_field_targets_names_move`
AFTER UPDATE OF `field_id` ON `nutrition_field_targets`
WHEN NEW.`field_id` IS NOT OLD.`field_id`
BEGIN
  UPDATE `nutrition_field_targets` SET
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_food_nutrition_names_move`
AFTER UPDATE OF `food_id`, `field_id` ON `food_nutrition`
WHEN NEW.`food_id` IS NOT OLD.`food_id` OR NEW.`field_id` IS NOT OLD.`field_id`
BEGIN
  UPDATE `food_nutrition` SET
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = NEW.`food_id`),
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_saved_meal_items_names_move`
AFTER UPDATE OF `saved_meal_id`, `food_id` ON `saved_meal_items`
WHEN NEW.`saved_meal_id` IS NOT OLD.`saved_meal_id` OR NEW.`food_id` IS NOT OLD.`food_id`
BEGIN
  UPDATE `saved_meal_items` SET
    `saved_meal_name` = (SELECT `name` FROM `saved_meals` WHERE `id` = NEW.`saved_meal_id`),
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = NEW.`food_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_meal_items_names_move`
AFTER UPDATE OF `meal_id`, `food_id` ON `meal_items`
WHEN NEW.`meal_id` IS NOT OLD.`meal_id` OR NEW.`food_id` IS NOT OLD.`food_id`
BEGIN
  UPDATE `meal_items` SET
    `meal_name` = (SELECT `name` FROM `meals` WHERE `id` = NEW.`meal_id`),
    `food_name` = (SELECT `name` FROM `foods` WHERE `id` = NEW.`food_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_meal_values_names_move`
AFTER UPDATE OF `meal_id`, `field_id` ON `meal_values`
WHEN NEW.`meal_id` IS NOT OLD.`meal_id` OR NEW.`field_id` IS NOT OLD.`field_id`
BEGIN
  UPDATE `meal_values` SET
    `meal_name` = (SELECT `name` FROM `meals` WHERE `id` = NEW.`meal_id`),
    `field_name` = (SELECT `name` FROM `nutrition_fields` WHERE `id` = NEW.`field_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_exercises_names_move`
AFTER UPDATE OF `muscle_group_id`, `measurement_kind` ON `exercises`
WHEN NEW.`muscle_group_id` IS NOT OLD.`muscle_group_id` OR NEW.`measurement_kind` IS NOT OLD.`measurement_kind`
BEGIN
  UPDATE `exercises` SET
    `muscle_group_name` = (SELECT `name` FROM `muscle_groups` WHERE `id` = NEW.`muscle_group_id`),
    `measurement_name` = (SELECT `name` FROM `measurement_options` WHERE `id` = NEW.`measurement_kind`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_exercise_links_names_move`
AFTER UPDATE OF `exercise_id` ON `exercise_links`
WHEN NEW.`exercise_id` IS NOT OLD.`exercise_id`
BEGIN
  UPDATE `exercise_links` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_exercise_media_names_move`
AFTER UPDATE OF `exercise_id` ON `exercise_media`
WHEN NEW.`exercise_id` IS NOT OLD.`exercise_id`
BEGIN
  UPDATE `exercise_media` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workout_template_exercises_names_move`
AFTER UPDATE OF `template_id`, `exercise_id` ON `workout_template_exercises`
WHEN NEW.`template_id` IS NOT OLD.`template_id` OR NEW.`exercise_id` IS NOT OLD.`exercise_id`
BEGIN
  UPDATE `workout_template_exercises` SET
    `template_name` = (SELECT `name` FROM `workout_templates` WHERE `id` = NEW.`template_id`),
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workouts_names_move`
AFTER UPDATE OF `template_id` ON `workouts`
WHEN NEW.`template_id` IS NOT OLD.`template_id`
BEGIN
  UPDATE `workouts` SET
    `template_name` = (SELECT `name` FROM `workout_templates` WHERE `id` = NEW.`template_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workout_exercises_names_move`
AFTER UPDATE OF `exercise_id` ON `workout_exercises`
WHEN NEW.`exercise_id` IS NOT OLD.`exercise_id`
BEGIN
  UPDATE `workout_exercises` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `id` = NEW.`id`;
  UPDATE `workout_sets` SET
    `exercise_name` = (SELECT `name` FROM `exercises` WHERE `id` = NEW.`exercise_id`)
  WHERE `workout_exercise_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_cardio_sessions_names_move`
AFTER UPDATE OF `cardio_type_id` ON `cardio_sessions`
WHEN NEW.`cardio_type_id` IS NOT OLD.`cardio_type_id`
BEGIN
  UPDATE `cardio_sessions` SET
    `cardio_type_name` = (SELECT `name` FROM `cardio_types` WHERE `id` = NEW.`cardio_type_id`)
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workout_sets_names_move`
AFTER UPDATE OF `workout_exercise_id` ON `workout_sets`
WHEN NEW.`workout_exercise_id` IS NOT OLD.`workout_exercise_id`
BEGIN
  UPDATE `workout_sets` SET
    `exercise_name` = (
    SELECT e.`name` FROM `workout_exercises` we
    JOIN `exercises` e ON e.`id` = we.`exercise_id`
    WHERE we.`id` = NEW.`workout_exercise_id`
  )
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_pins_names_move`
AFTER UPDATE OF `kind`, `item_id` ON `pins`
WHEN NEW.`kind` IS NOT OLD.`kind` OR NEW.`item_id` IS NOT OLD.`item_id`
BEGIN
  UPDATE `pins` SET
    `item_name` = CASE NEW.`kind`
    WHEN 'exercise' THEN (SELECT `name` FROM `exercises` WHERE `id` = NEW.`item_id`)
    WHEN 'food' THEN (SELECT `name` FROM `foods` WHERE `id` = NEW.`item_id`)
    WHEN 'savedMeal' THEN (SELECT `name` FROM `saved_meals` WHERE `id` = NEW.`item_id`)
    WHEN 'template' THEN (SELECT `name` FROM `workout_templates` WHERE `id` = NEW.`item_id`)
  END
  WHERE `id` = NEW.`id`;
END;--> statement-breakpoint
-- 5 · Renaming the original rewrites every copy of it. Only on a real
--     rename: saving a colour or a sort order leaves the copies alone.
CREATE TRIGGER `trg_hour_categories_rename`
AFTER UPDATE OF `name` ON `hour_categories`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `hour_entries` SET `category_name` = NEW.`name` WHERE `category_id` = NEW.`id`;
  UPDATE `hour_category_targets` SET `category_name` = NEW.`name` WHERE `category_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_nutrition_fields_rename`
AFTER UPDATE OF `name` ON `nutrition_fields`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `nutrition_entries` SET `field_name` = NEW.`name` WHERE `field_id` = NEW.`id`;
  UPDATE `nutrition_field_targets` SET `field_name` = NEW.`name` WHERE `field_id` = NEW.`id`;
  UPDATE `food_nutrition` SET `field_name` = NEW.`name` WHERE `field_id` = NEW.`id`;
  UPDATE `meal_values` SET `field_name` = NEW.`name` WHERE `field_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_foods_rename`
AFTER UPDATE OF `name` ON `foods`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `food_nutrition` SET `food_name` = NEW.`name` WHERE `food_id` = NEW.`id`;
  UPDATE `saved_meal_items` SET `food_name` = NEW.`name` WHERE `food_id` = NEW.`id`;
  UPDATE `meal_items` SET `food_name` = NEW.`name` WHERE `food_id` = NEW.`id`;
  UPDATE `pins` SET `item_name` = NEW.`name` WHERE `kind` = 'food' AND `item_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_saved_meals_rename`
AFTER UPDATE OF `name` ON `saved_meals`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `saved_meal_items` SET `saved_meal_name` = NEW.`name` WHERE `saved_meal_id` = NEW.`id`;
  UPDATE `pins` SET `item_name` = NEW.`name` WHERE `kind` = 'savedMeal' AND `item_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_meals_rename`
AFTER UPDATE OF `name` ON `meals`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `meal_items` SET `meal_name` = NEW.`name` WHERE `meal_id` = NEW.`id`;
  UPDATE `meal_values` SET `meal_name` = NEW.`name` WHERE `meal_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_muscle_groups_rename`
AFTER UPDATE OF `name` ON `muscle_groups`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `exercises` SET `muscle_group_name` = NEW.`name` WHERE `muscle_group_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_measurement_options_rename`
AFTER UPDATE OF `name` ON `measurement_options`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `exercises` SET `measurement_name` = NEW.`name` WHERE `measurement_kind` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_exercises_rename`
AFTER UPDATE OF `name` ON `exercises`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `exercise_links` SET `exercise_name` = NEW.`name` WHERE `exercise_id` = NEW.`id`;
  UPDATE `exercise_media` SET `exercise_name` = NEW.`name` WHERE `exercise_id` = NEW.`id`;
  UPDATE `workout_template_exercises` SET `exercise_name` = NEW.`name` WHERE `exercise_id` = NEW.`id`;
  UPDATE `workout_exercises` SET `exercise_name` = NEW.`name` WHERE `exercise_id` = NEW.`id`;
  UPDATE `workout_sets` SET `exercise_name` = NEW.`name`
  WHERE `workout_exercise_id` IN (SELECT `id` FROM `workout_exercises` WHERE `exercise_id` = NEW.`id`);
  UPDATE `pins` SET `item_name` = NEW.`name` WHERE `kind` = 'exercise' AND `item_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_workout_templates_rename`
AFTER UPDATE OF `name` ON `workout_templates`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `workout_template_exercises` SET `template_name` = NEW.`name` WHERE `template_id` = NEW.`id`;
  UPDATE `workouts` SET `template_name` = NEW.`name` WHERE `template_id` = NEW.`id`;
  UPDATE `pins` SET `item_name` = NEW.`name` WHERE `kind` = 'template' AND `item_id` = NEW.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `trg_cardio_types_rename`
AFTER UPDATE OF `name` ON `cardio_types`
WHEN NEW.`name` IS NOT OLD.`name`
BEGIN
  UPDATE `cardio_sessions` SET `cardio_type_name` = NEW.`name` WHERE `cardio_type_id` = NEW.`id`;
END;
