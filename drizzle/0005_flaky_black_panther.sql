CREATE TABLE `body_weights` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`entry_date` text NOT NULL,
	`kg` real NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ux_body_weights_date` ON `body_weights` (`entry_date`) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE INDEX `ix_body_weights_date` ON `body_weights` (`entry_date`);