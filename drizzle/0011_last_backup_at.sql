-- The settings row learns when a backup was last exported.
--
-- One nullable column, so every existing phone reads NULL — "never" — until
-- its next export, which is the truth: the app kept no record of the exports
-- made before this. Nothing is backfilled because there is nothing to
-- backfill from.
ALTER TABLE `settings` ADD `last_backup_at` text;