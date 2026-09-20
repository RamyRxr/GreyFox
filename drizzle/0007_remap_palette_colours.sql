-- Remaps every colour written under the old palette onto the new data slots.
--
-- A category's colour is a column, not a token: it is written when the row is
-- created and nothing in the theme file reaches it afterwards. So swapping the
-- palette without this leaves a database seeded before the change showing the
-- old teal and pink forever, beside new rows in the new hues — both palettes
-- on one chart.
--
-- Old -> new, per docs/theming.md:
--   #9184d9 purple -> #3987e5 blue     (slot 1)
--   #7ab8b0 teal   -> #199e70 aqua     (slot 3)
--   #7a9fd9 blue   -> #3987e5 blue     (slot 1)
--   #d98fa8 pink   -> #d55181 magenta  (slot 5)
--   #d9b784 gold   -> #c98500 yellow   (slot 4)
--
-- Purple and the old blue both land on slot 1, so a database holding both ends
-- up with two categories the same colour. That is correct and deliberate: they
-- were two hues, the new palette is entered in a fixed order, and inventing a
-- different slot for one of them would break that order. Two categories
-- sharing a colour is visible and fixable from the picker in four taps; a
-- palette whose order has been quietly bent is neither.
--
-- Only rows still carrying an old literal are touched. Anything already in a
-- new hue, and anything the user picked themselves, is left exactly as it is.

UPDATE `hour_categories` SET `color` = '#3987e5', `updated_at` = `updated_at` WHERE `color` = '#9184d9';--> statement-breakpoint
UPDATE `hour_categories` SET `color` = '#199e70', `updated_at` = `updated_at` WHERE `color` = '#7ab8b0';--> statement-breakpoint
UPDATE `hour_categories` SET `color` = '#3987e5', `updated_at` = `updated_at` WHERE `color` = '#7a9fd9';--> statement-breakpoint
UPDATE `hour_categories` SET `color` = '#d55181', `updated_at` = `updated_at` WHERE `color` = '#d98fa8';--> statement-breakpoint
UPDATE `hour_categories` SET `color` = '#c98500', `updated_at` = `updated_at` WHERE `color` = '#d9b784';--> statement-breakpoint
UPDATE `nutrition_fields` SET `color` = '#3987e5' WHERE `color` = '#9184d9';--> statement-breakpoint
UPDATE `nutrition_fields` SET `color` = '#199e70' WHERE `color` = '#7ab8b0';--> statement-breakpoint
UPDATE `nutrition_fields` SET `color` = '#3987e5' WHERE `color` = '#7a9fd9';--> statement-breakpoint
UPDATE `nutrition_fields` SET `color` = '#d55181' WHERE `color` = '#d98fa8';--> statement-breakpoint
UPDATE `nutrition_fields` SET `color` = '#c98500' WHERE `color` = '#d9b784';
