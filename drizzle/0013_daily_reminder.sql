-- The settings row learns the daily "log today" reminder.
--
-- Off for every existing phone, so nothing starts notifying anyone after an
-- update: the reminder is something you switch on. The time defaults to 20:00
-- (1200 minutes after midnight) and is kept when the reminder is switched off.
-- Two plain added columns, so no table is rebuilt and the name triggers from
-- 0012 are untouched.
ALTER TABLE `settings` ADD `reminder_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `reminder_minutes` integer DEFAULT 1200 NOT NULL;