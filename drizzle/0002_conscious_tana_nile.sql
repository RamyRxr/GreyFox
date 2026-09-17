CREATE TABLE `pins` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`kind` text NOT NULL,
	`item_id` text NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_pins_kind_item` ON `pins` (`kind`,`item_id`) WHERE deleted_at IS NULL;--> statement-breakpoint
ALTER TABLE `cardio_sessions` ADD `title` text;