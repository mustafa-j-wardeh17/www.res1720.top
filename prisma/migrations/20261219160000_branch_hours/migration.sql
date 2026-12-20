-- Each branch keeps its own opening hours. Existing branches start with the
-- hours of the first place under About › Where to find us, as the site used.

-- AlterTable
ALTER TABLE `branches` ADD COLUMN `closes_at` CHAR(5) NOT NULL DEFAULT '00:00',
    ADD COLUMN `day_end` ENUM('saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday') NOT NULL DEFAULT 'thursday',
    ADD COLUMN `day_start` ENUM('saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday') NOT NULL DEFAULT 'saturday',
    ADD COLUMN `opens_at` CHAR(5) NOT NULL DEFAULT '10:00';


UPDATE `branches` AS b
JOIN (
  SELECT l.`day_start`, l.`day_end`, l.`opens_at`, l.`closes_at`
  FROM `page_locations` AS l
  JOIN `page_sections` AS s ON s.`id` = l.`section_id`
  WHERE s.`page` = 'about' AND s.`key` = 'locations'
  ORDER BY l.`sort_order`, l.`id`
  LIMIT 1
) AS first_place
SET b.`day_start` = first_place.`day_start`,
    b.`day_end`   = first_place.`day_end`,
    b.`opens_at`  = first_place.`opens_at`,
    b.`closes_at` = first_place.`closes_at`;
