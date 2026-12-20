-- The home page's single "Best sellers" section becomes one section per badge:
-- each badge marked for the home page carries its own eyebrow, title, subtitle
-- and button, written on the badge form.

-- AlterTable
ALTER TABLE `product_badges` ADD COLUMN `eyebrow_ar` VARCHAR(120) NULL,
    ADD COLUMN `eyebrow_en` VARCHAR(120) NULL,
    ADD COLUMN `link_href` VARCHAR(500) NULL,
    ADD COLUMN `link_label_ar` VARCHAR(80) NULL,
    ADD COLUMN `link_label_en` VARCHAR(80) NULL,
    ADD COLUMN `subtitle_ar` VARCHAR(500) NULL,
    ADD COLUMN `subtitle_en` VARCHAR(500) NULL,
    ADD COLUMN `title_ar` VARCHAR(160) NULL,
    ADD COLUMN `title_en` VARCHAR(160) NULL;

-- ── Data ─────────────────────────────────────────────────────────────────────
-- A button that leads to the menu showing only the badge's own products, unless
-- someone picks another destination.
UPDATE `product_badges` SET `link_href` = 'badge:menu';

-- Best seller takes over from the old section. First the wording the site
-- shipped with, for a database that never had that section (a fresh one, which
-- is seeded only after its migrations)…
UPDATE `product_badges` SET
    `title_en` = 'BEST SELLERS',
    `title_ar` = 'الأكثر طلباً',
    `eyebrow_en` = 'THE HALL OF FLAME',
    `eyebrow_ar` = 'قائمة النار',
    `subtitle_en` = 'The ones that leave the plancha fastest — and come back most.',
    `subtitle_ar` = 'الأكثر خروجاً من الصاج — والأكثر عودة.',
    `link_label_en` = 'BROWSE FULL MENU',
    `link_label_ar` = 'تصفّح المنيو كامل',
    `link_href` = '/menu'
WHERE `slug` = 'best-seller';

-- …then the owner's own wording and button, where the section exists. A section
-- they had switched off leaves the badge off the home page too.
UPDATE `product_badges` AS `badge`
JOIN `page_sections` AS `section` ON `section`.`page` = 'home' AND `section`.`key` = 'best_sellers'
LEFT JOIN `page_buttons` AS `button` ON `button`.`id` = (
    SELECT `first`.`id` FROM `page_buttons` AS `first`
    WHERE `first`.`section_id` = `section`.`id`
    ORDER BY `first`.`sort_order`, `first`.`id`
    LIMIT 1
)
SET
    `badge`.`eyebrow_en` = `section`.`badge_en`,
    `badge`.`eyebrow_ar` = `section`.`badge_ar`,
    `badge`.`title_en` = COALESCE(NULLIF(`section`.`title_en`, ''), `badge`.`title_en`),
    `badge`.`title_ar` = COALESCE(NULLIF(`section`.`title_ar`, ''), `badge`.`title_ar`),
    `badge`.`subtitle_en` = `section`.`subtitle_en`,
    `badge`.`subtitle_ar` = `section`.`subtitle_ar`,
    `badge`.`link_label_en` = `button`.`label_en`,
    `badge`.`link_label_ar` = `button`.`label_ar`,
    `badge`.`link_href` = COALESCE(`button`.`href`, 'badge:menu'),
    `badge`.`featured` = `badge`.`featured` AND `section`.`visible`
WHERE `badge`.`slug` = 'best-seller';

-- Any other badge already marked for the home page gets a section at once, under
-- its own name until someone writes a title for it.
UPDATE `product_badges` SET `title_en` = UPPER(`name_en`), `title_ar` = `name_ar`
WHERE `featured` AND (`title_en` IS NULL OR `title_ar` IS NULL);

-- The old section, with its button.
DELETE FROM `page_sections` WHERE `key` = 'best_sellers';

-- AlterTable
ALTER TABLE `page_sections` MODIFY `key` ENUM('hero', 'marquee', 'loyalty', 'craft', 'coverage', 'gallery', 'reviews', 'newsletter', 'lede', 'story', 'stats', 'team', 'locations', 'press', 'channels', 'form', 'response_times', 'social', 'faqs', 'cta', 'articles') NOT NULL;
