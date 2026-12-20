-- CreateTable
CREATE TABLE `menu_categories` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(80) NOT NULL,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `description_en` VARCHAR(240) NULL,
    `description_ar` VARCHAR(240) NULL,
    `image` VARCHAR(500) NULL,
    `status` ENUM('live', 'draft') NOT NULL DEFAULT 'draft',
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `menu_categories_slug_key`(`slug`),
    INDEX `menu_categories_status_sort_order_idx`(`status`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `category_id` INTEGER UNSIGNED NOT NULL,
    `slug` VARCHAR(80) NOT NULL,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `description_en` VARCHAR(240) NULL,
    `description_ar` VARCHAR(240) NULL,
    `image` VARCHAR(500) NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `badge` ENUM('none', 'best', 'new', 'hot') NOT NULL DEFAULT 'none',
    `status` ENUM('live', 'draft') NOT NULL DEFAULT 'draft',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `menu_items_slug_key`(`slug`),
    INDEX `menu_items_category_id_status_idx`(`category_id`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_item_option_groups` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `menu_item_id` INTEGER UNSIGNED NOT NULL,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `menu_item_option_groups_menu_item_id_sort_order_idx`(`menu_item_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_item_options` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `group_id` INTEGER UNSIGNED NOT NULL,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `price_delta` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `is_default` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `menu_item_options_group_id_sort_order_idx`(`group_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `menu_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_item_option_groups` ADD CONSTRAINT `menu_item_option_groups_menu_item_id_fkey` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_item_options` ADD CONSTRAINT `menu_item_options_group_id_fkey` FOREIGN KEY (`group_id`) REFERENCES `menu_item_option_groups`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
