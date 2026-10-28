-- The language setting stores a code — 'en', 'fr' — or 'system', to follow
-- the phone.
--
-- It held the label of a control that did nothing: 'English' was written by
-- the first-run seed and never read, so it says nothing anyone chose, and it
-- becomes 'system'. 'Français' is the one value a person could have picked on
-- purpose, and becomes 'fr'. A code already in place is kept, and anything
-- else follows the phone.
UPDATE `settings` SET `language` = CASE `language`
  WHEN 'Français' THEN 'fr'
  WHEN 'fr' THEN 'fr'
  WHEN 'en' THEN 'en'
  ELSE 'system'
END;
