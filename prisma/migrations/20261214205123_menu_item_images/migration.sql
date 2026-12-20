-- CreateTable
CREATE TABLE `menu_item_images` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `menu_item_id` INTEGER UNSIGNED NOT NULL,
    `path` VARCHAR(500) NOT NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `menu_item_images_menu_item_id_sort_order_idx`(`menu_item_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `menu_item_images` ADD CONSTRAINT `menu_item_images_menu_item_id_fkey` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Every item's one photo becomes its default photo, before the column goes.
INSERT INTO `menu_item_images` (`menu_item_id`, `path`, `is_default`)
SELECT `id`, `image`, true FROM `menu_items` WHERE `image` IS NOT NULL AND `image` <> '';

-- AlterTable
ALTER TABLE `menu_items` DROP COLUMN `image`;
