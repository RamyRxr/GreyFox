CREATE TABLE `cardio_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`cardio_type_id` text NOT NULL,
	`session_date` text NOT NULL,
	`status` text NOT NULL,
	`started_at` text NOT NULL,
	`ended_at` text,
	`duration_seconds` integer NOT NULL,
	`distance_m` real NOT NULL,
	`calories` integer,
	`notes` text,
	`target_distance_m` real,
	`target_duration_seconds` integer,
	`target_calories` integer,
	`target_pace_s_per_km` integer,
	FOREIGN KEY (`cardio_type_id`) REFERENCES `cardio_types`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_cardio_sessions_date` ON `cardio_sessions` (`session_date`);--> statement-breakpoint
CREATE TABLE `cardio_track_points` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`session_id` text NOT NULL,
	`recorded_at` text NOT NULL,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`altitude_m` real,
	`accuracy_m` real,
	`speed_mps` real,
	FOREIGN KEY (`session_id`) REFERENCES `cardio_sessions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_cardio_track_points_session` ON `cardio_track_points` (`session_id`);--> statement-breakpoint
CREATE TABLE `cardio_types` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`description` text,
	`is_default` integer NOT NULL,
	`weekly_distance_goal_m` integer,
	`weekly_session_goal` integer,
	`sort_order` integer NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE TABLE `exercise_links` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`exercise_id` text NOT NULL,
	`url` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `exercise_media` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`exercise_id` text NOT NULL,
	`kind` text NOT NULL,
	`filename` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`muscle_group_id` text NOT NULL,
	`description` text,
	`equipment` text,
	`measurement_kind` text NOT NULL,
	`archived_at` text,
	FOREIGN KEY (`muscle_group_id`) REFERENCES `muscle_groups`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_exercises_muscle_group` ON `exercises` (`muscle_group_id`);--> statement-breakpoint
CREATE TABLE `food_nutrition` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`food_id` text NOT NULL,
	`field_id` text NOT NULL,
	`per_100g` real NOT NULL,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`field_id`) REFERENCES `nutrition_fields`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_food_nutrition_food_field` ON `food_nutrition` (`food_id`,`field_id`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `foods` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`image_uri` text,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `hour_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`target_hours_per_day` real,
	`show_on_graph` integer NOT NULL,
	`show_target_on_graph` integer NOT NULL,
	`sort_order` integer NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE TABLE `hour_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`category_id` text NOT NULL,
	`entry_date` text NOT NULL,
	`hours` real NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `hour_categories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_hour_entries_category_date` ON `hour_entries` (`category_id`,`entry_date`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE INDEX `ix_hour_entries_date` ON `hour_entries` (`entry_date`);--> statement-breakpoint
CREATE TABLE `meal_items` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`meal_id` text NOT NULL,
	`food_id` text NOT NULL,
	`grams` real NOT NULL,
	FOREIGN KEY (`meal_id`) REFERENCES `meals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `meals` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`entry_date` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ix_meals_date` ON `meals` (`entry_date`);--> statement-breakpoint
CREATE TABLE `measurement_options` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`hint` text NOT NULL,
	`basis` text NOT NULL,
	`built_in` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `muscle_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `nutrition_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`field_id` text NOT NULL,
	`entry_date` text NOT NULL,
	`value` real NOT NULL,
	FOREIGN KEY (`field_id`) REFERENCES `nutrition_fields`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_nutrition_entries_field_date` ON `nutrition_entries` (`field_id`,`entry_date`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE INDEX `ix_nutrition_entries_date` ON `nutrition_entries` (`entry_date`);--> statement-breakpoint
CREATE TABLE `nutrition_fields` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`unit` text NOT NULL,
	`color` text NOT NULL,
	`show_on_graph` integer NOT NULL,
	`show_target_on_graph` integer NOT NULL,
	`daily_target` real,
	`sort_order` integer NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE TABLE `saved_meal_items` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`saved_meal_id` text NOT NULL,
	`food_id` text NOT NULL,
	`grams` real NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`saved_meal_id`) REFERENCES `saved_meals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`food_id`) REFERENCES `foods`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `saved_meals` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`theme` text NOT NULL,
	`language` text NOT NULL,
	`start_of_week` integer NOT NULL,
	`default_graph_view` text NOT NULL,
	`todo_mode` text NOT NULL,
	`show_hour_targets` integer NOT NULL,
	`rest_timer_seconds` integer NOT NULL,
	`seeded_at` text
);
--> statement-breakpoint
CREATE TABLE `todos` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`entry_date` text NOT NULL,
	`text` text NOT NULL,
	`done` integer NOT NULL,
	`quadrant` text,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ix_todos_date` ON `todos` (`entry_date`);--> statement-breakpoint
CREATE TABLE `workout_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`workout_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`sort_order` integer NOT NULL,
	`note` text,
	FOREIGN KEY (`workout_id`) REFERENCES `workouts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_workout_exercises_workout_exercise` ON `workout_exercises` (`workout_id`,`exercise_id`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE TABLE `workout_sets` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`workout_exercise_id` text NOT NULL,
	`set_number` integer NOT NULL,
	`reps` integer NOT NULL,
	`weight_kg` real NOT NULL,
	FOREIGN KEY (`workout_exercise_id`) REFERENCES `workout_exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `workout_template_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`template_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `workout_templates`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `workout_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`rest_seconds` integer,
	`planned_minutes` integer,
	`sort_order` integer NOT NULL,
	`archived_at` text
);
--> statement-breakpoint
CREATE TABLE `workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`workout_date` text NOT NULL,
	`template_id` text,
	`notes` text,
	`finished_at` text,
	`minutes` integer,
	FOREIGN KEY (`template_id`) REFERENCES `workout_templates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_workouts_date` ON `workouts` (`workout_date`);