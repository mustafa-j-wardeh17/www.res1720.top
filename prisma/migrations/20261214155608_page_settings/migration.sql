-- CreateTable
CREATE TABLE `page_sections` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `page` ENUM('home', 'menu', 'about', 'contact', 'faq', 'terms', 'privacy') NOT NULL,
    `key` ENUM('hero', 'marquee', 'loyalty', 'best_sellers', 'craft', 'coverage', 'gallery', 'reviews', 'newsletter', 'lede', 'story', 'stats', 'team', 'locations', 'press', 'channels', 'form', 'response_times', 'social', 'faqs', 'cta', 'articles') NOT NULL,
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `source_id` INTEGER UNSIGNED NULL,
    `badge_en` VARCHAR(120) NULL,
    `badge_ar` VARCHAR(120) NULL,
    `title_en` VARCHAR(160) NULL,
    `title_ar` VARCHAR(160) NULL,
    `subtitle_en` VARCHAR(500) NULL,
    `subtitle_ar` VARCHAR(500) NULL,
    `revised_on` DATE NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `page_sections_page_key_key`(`page`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_heroes` (
    `section_id` INTEGER UNSIGNED NOT NULL,
    `image` VARCHAR(500) NOT NULL,
    `image_alt_en` VARCHAR(160) NOT NULL,
    `image_alt_ar` VARCHAR(160) NOT NULL,
    `poster_one_en` VARCHAR(80) NOT NULL,
    `poster_one_ar` VARCHAR(80) NOT NULL,
    `poster_two_en` VARCHAR(80) NOT NULL,
    `poster_two_ar` VARCHAR(80) NOT NULL,
    `title_line_one_en` VARCHAR(40) NOT NULL,
    `title_line_one_ar` VARCHAR(40) NOT NULL,
    `title_line_two_en` VARCHAR(40) NOT NULL,
    `title_line_two_ar` VARCHAR(40) NOT NULL,
    `word_en` VARCHAR(40) NOT NULL,
    `word_ar` VARCHAR(40) NOT NULL,
    `secondary_subtitle_en` VARCHAR(500) NOT NULL,
    `secondary_subtitle_ar` VARCHAR(500) NOT NULL,

    PRIMARY KEY (`section_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_stories` (
    `section_id` INTEGER UNSIGNED NOT NULL,
    `image` VARCHAR(500) NOT NULL,
    `image_alt_en` VARCHAR(160) NOT NULL,
    `image_alt_ar` VARCHAR(160) NOT NULL,
    `since_year` SMALLINT UNSIGNED NOT NULL,
    `details_en` TEXT NOT NULL,
    `details_ar` TEXT NOT NULL,

    PRIMARY KEY (`section_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_buttons` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `label_en` VARCHAR(80) NOT NULL,
    `label_ar` VARCHAR(80) NOT NULL,
    `href` VARCHAR(500) NULL,
    `icon` ENUM('whatsapp', 'phone', 'mail', 'pin', 'chat') NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_buttons_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_inputs` (
    `section_id` INTEGER UNSIGNED NOT NULL,
    `field` ENUM('search', 'name', 'phone', 'email', 'message') NOT NULL,
    `placeholder_en` VARCHAR(120) NOT NULL,
    `placeholder_ar` VARCHAR(120) NOT NULL,

    PRIMARY KEY (`section_id`, `field`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_texts` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `text_en` VARCHAR(255) NOT NULL,
    `text_ar` VARCHAR(255) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_texts_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_entries` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `title_en` VARCHAR(200) NOT NULL,
    `title_ar` VARCHAR(200) NOT NULL,
    `description_en` TEXT NOT NULL,
    `description_ar` TEXT NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_entries_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_gallery_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `image` VARCHAR(500) NOT NULL,
    `title_en` VARCHAR(80) NOT NULL,
    `title_ar` VARCHAR(80) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_gallery_items_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_reviews` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `rating` TINYINT UNSIGNED NOT NULL DEFAULT 5,
    `comment_en` VARCHAR(500) NOT NULL,
    `comment_ar` VARCHAR(500) NOT NULL,
    `owner_en` VARCHAR(120) NOT NULL,
    `owner_ar` VARCHAR(120) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_reviews_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_stats` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `value_en` VARCHAR(40) NOT NULL,
    `value_ar` VARCHAR(40) NOT NULL,
    `title_en` VARCHAR(120) NOT NULL,
    `title_ar` VARCHAR(120) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_stats_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_team_members` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `image` VARCHAR(500) NOT NULL,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `position_en` VARCHAR(80) NOT NULL,
    `position_ar` VARCHAR(80) NOT NULL,
    `description_en` VARCHAR(500) NOT NULL,
    `description_ar` VARCHAR(500) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_team_members_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_locations` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `city_en` VARCHAR(80) NOT NULL,
    `city_ar` VARCHAR(80) NOT NULL,
    `address_en` VARCHAR(255) NOT NULL,
    `address_ar` VARCHAR(255) NOT NULL,
    `day_start` ENUM('saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday') NOT NULL,
    `day_end` ENUM('saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday') NOT NULL,
    `opens_at` CHAR(5) NOT NULL,
    `closes_at` CHAR(5) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_locations_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_channels` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `icon` ENUM('whatsapp', 'phone', 'mail', 'pin', 'chat') NOT NULL,
    `title_en` VARCHAR(80) NOT NULL,
    `title_ar` VARCHAR(80) NOT NULL,
    `subtitle_en` VARCHAR(255) NOT NULL,
    `subtitle_ar` VARCHAR(255) NOT NULL,
    `link_label_en` VARCHAR(80) NOT NULL,
    `link_label_ar` VARCHAR(80) NOT NULL,
    `href` VARCHAR(500) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_channels_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_social_links` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `section_id` INTEGER UNSIGNED NOT NULL,
    `title_en` VARCHAR(80) NOT NULL,
    `title_ar` VARCHAR(80) NOT NULL,
    `href` VARCHAR(500) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `page_social_links_section_id_sort_order_idx`(`section_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `page_sections` ADD CONSTRAINT `page_sections_source_id_fkey` FOREIGN KEY (`source_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_heroes` ADD CONSTRAINT `page_heroes_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_stories` ADD CONSTRAINT `page_stories_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_buttons` ADD CONSTRAINT `page_buttons_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_inputs` ADD CONSTRAINT `page_inputs_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_texts` ADD CONSTRAINT `page_texts_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_entries` ADD CONSTRAINT `page_entries_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_gallery_items` ADD CONSTRAINT `page_gallery_items_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_reviews` ADD CONSTRAINT `page_reviews_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_stats` ADD CONSTRAINT `page_stats_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_team_members` ADD CONSTRAINT `page_team_members_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_locations` ADD CONSTRAINT `page_locations_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_channels` ADD CONSTRAINT `page_channels_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_social_links` ADD CONSTRAINT `page_social_links_section_id_fkey` FOREIGN KEY (`section_id`) REFERENCES `page_sections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
