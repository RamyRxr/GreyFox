CREATE TABLE `meal_values` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`meal_id` text NOT NULL,
	`field_id` text NOT NULL,
	`value` real NOT NULL,
	FOREIGN KEY (`meal_id`) REFERENCES `meals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`field_id`) REFERENCES `nutrition_fields`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_meal_values_meal_field` ON `meal_values` (`meal_id`,`field_id`) WHERE deleted_at IS NULL;