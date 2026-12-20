-- Product badges move from a fixed list (best / new / hot) to a table that staff
-- manage from the product form.

-- CreateTable
CREATE TABLE `product_badges` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(40) NOT NULL,
    `name_en` VARCHAR(24) NOT NULL,
    `name_ar` VARCHAR(24) NOT NULL,
    `tone` ENUM('yolk', 'amber', 'red', 'ox', 'lime', 'grass', 'white') NOT NULL DEFAULT 'yolk',
    `featured` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `product_badges_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ── Data ─────────────────────────────────────────────────────────────────────
-- The three badges the menu had become the first rows, in the same colours and
-- the same "Featured" order. Best seller keeps filling the home page's row.
-- The app keeps its times in UTC, hence UTC_TIMESTAMP and not NOW().
INSERT INTO `product_badges` (`slug`, `name_en`, `name_ar`, `tone`, `featured`, `sort_order`, `created_at`, `updated_at`) VALUES
    ('best-seller', 'Best seller', 'الأكثر طلباً', 'yolk', true, 0, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
    ('new', 'New', 'جديد', 'lime', false, 1, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
    ('extra-hot', 'Extra hot', 'حار جداً', 'red', false, 2, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

-- AlterTable
ALTER TABLE `menu_items` ADD COLUMN `badge_id` INTEGER UNSIGNED NULL;

-- Every product keeps the badge it wore.
UPDATE `menu_items` AS `item`
JOIN `product_badges` AS `badge` ON `badge`.`slug` = CASE `item`.`badge`
    WHEN 'best' THEN 'best-seller'
    WHEN 'new' THEN 'new'
    WHEN 'hot' THEN 'extra-hot'
END
SET `item`.`badge_id` = `badge`.`id`;

-- AlterTable
ALTER TABLE `menu_items` DROP COLUMN `badge`;

-- CreateIndex
CREATE INDEX `menu_items_badge_id_idx` ON `menu_items`(`badge_id`);

-- AddForeignKey
-- Deleting a badge takes it off its products and nothing else.
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_badge_id_fkey` FOREIGN KEY (`badge_id`) REFERENCES `product_badges`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
