-- CreateTable
CREATE TABLE `page_meta` (
    `page` ENUM('home', 'menu', 'about', 'contact', 'faq', 'terms', 'privacy') NOT NULL,
    `title_en` VARCHAR(160) NOT NULL,
    `title_ar` VARCHAR(160) NOT NULL,
    `description_en` VARCHAR(320) NOT NULL,
    `description_ar` VARCHAR(320) NOT NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`page`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shop_settings` (
    `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    `whatsapp` VARCHAR(20) NOT NULL,
    `phone` VARCHAR(30) NOT NULL,
    `email` VARCHAR(190) NOT NULL,
    `address_en` VARCHAR(255) NOT NULL,
    `address_ar` VARCHAR(255) NOT NULL,
    `delivery_fee` DECIMAL(10, 2) NOT NULL,
    `free_delivery_above` DECIMAL(10, 2) NULL,
    `blurb_en` VARCHAR(255) NOT NULL,
    `blurb_ar` VARCHAR(255) NOT NULL,
    `made_in_en` VARCHAR(80) NOT NULL,
    `made_in_ar` VARCHAR(80) NOT NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


-- Databases that are already in use. On a new one these find nothing to do, and
-- the seed brings the same content.

-- Buttons that went to the shop's own number and address now follow
-- `shop_settings`, so a new number is typed once. Anything else is left alone.
UPDATE `page_buttons` SET `href` = 'whatsapp:' WHERE `href` = 'https://wa.me/970569470288';
UPDATE `page_channels` SET `href` = 'whatsapp:' WHERE `href` = 'https://wa.me/970569470288';
UPDATE `page_channels` SET `href` = 'tel:' WHERE `href` = 'tel:+970569470288';
UPDATE `page_channels` SET `href` = 'mailto:' WHERE `href` = 'mailto:hello@smashfire.ps';

-- The contact form's topics, which were written in the code until now.
INSERT INTO `page_texts` (`section_id`, `text_en`, `text_ar`, `sort_order`)
SELECT `section`.`id`, `topic`.`text_en`, `topic`.`text_ar`, `topic`.`sort_order`
FROM `page_sections` AS `section`
JOIN (
    SELECT 'An order I placed' AS `text_en`, 'طلب قدّمته' AS `text_ar`, 0 AS `sort_order`
    UNION ALL SELECT 'Catering / big group', 'حفلة / مجموعة كبيرة', 1
    UNION ALL SELECT 'Feedback or a complaint', 'ملاحظة أو شكوى', 2
    UNION ALL SELECT 'I want to work here', 'أريد العمل معكم', 3
    UNION ALL SELECT 'Something else', 'شيء آخر', 4
) AS `topic`
WHERE `section`.`page` = 'contact' AND `section`.`key` = 'form';
