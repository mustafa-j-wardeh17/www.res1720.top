/*
  Warnings:

  - You are about to drop the column `delivery_fee` on the `shop_settings` table. All the data in the column will be lost.
  - You are about to drop the column `free_delivery_above` on the `shop_settings` table. All the data in the column will be lost.
  - The primary key for the `user_permissions` table will be changed. If it partially fails, the table could be left without primary key constraint.

*/
-- AlterTable
ALTER TABLE `user_permissions` DROP PRIMARY KEY,
    MODIFY `resource` ENUM('orders', 'customers', 'products', 'categories', 'customization') NOT NULL,
    ADD PRIMARY KEY (`user_id`, `resource`);

-- CreateTable
CREATE TABLE `order_settings` (
    `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
    `orders_open` BOOLEAN NOT NULL DEFAULT true,
    `pickup_enabled` BOOLEAN NOT NULL DEFAULT true,
    `cash_enabled` BOOLEAN NOT NULL DEFAULT true,
    `card_enabled` BOOLEAN NOT NULL DEFAULT false,
    `lahza_public_key` VARCHAR(120) NULL,
    `lahza_secret_key` VARCHAR(400) NULL,
    `free_delivery_over_enabled` BOOLEAN NOT NULL DEFAULT false,
    `free_delivery_over` DECIMAL(10, 2) NULL,
    `free_delivery_period_enabled` BOOLEAN NOT NULL DEFAULT false,
    `free_delivery_from` DATE NULL,
    `free_delivery_until` DATE NULL,
    `order_discount_enabled` BOOLEAN NOT NULL DEFAULT false,
    `order_discount_kind` ENUM('percent', 'amount') NOT NULL DEFAULT 'percent',
    `order_discount_value` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `order_discount_minimum` DECIMAL(10, 2) NULL,
    `order_discount_from` DATE NULL,
    `order_discount_until` DATE NULL,
    `product_discounts_enabled` BOOLEAN NOT NULL DEFAULT false,
    `product_discounts_from` DATE NULL,
    `product_discounts_until` DATE NULL,
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_discounts` (
    `menu_item_id` INTEGER UNSIGNED NOT NULL,
    `percent` TINYINT UNSIGNED NOT NULL,

    PRIMARY KEY (`menu_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `delivery_areas` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `fee` DECIMAL(10, 2) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `delivery_areas_active_sort_order_idx`(`active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customers` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `phone` CHAR(10) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `discount_percent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `notes` VARCHAR(500) NULL,
    `last_order_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `customers_phone_key`(`phone`),
    INDEX `customers_last_order_at_idx`(`last_order_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `token_hash` CHAR(64) NOT NULL,
    `idempotency_key` VARCHAR(64) NOT NULL,
    `customer_id` INTEGER UNSIGNED NULL,
    `customer_name` VARCHAR(60) NOT NULL,
    `customer_phone` CHAR(10) NOT NULL,
    `locale` VARCHAR(2) NOT NULL DEFAULT 'ar',
    `type` ENUM('delivery', 'pickup') NOT NULL,
    `status` ENUM('awaiting_payment', 'new', 'preparing', 'out_for_delivery', 'ready', 'completed', 'cancelled') NOT NULL,
    `payment_method` ENUM('cash', 'card') NOT NULL,
    `payment_status` ENUM('unpaid', 'pending', 'paid', 'failed') NOT NULL,
    `delivery_area_id` INTEGER UNSIGNED NULL,
    `area_name_en` VARCHAR(80) NULL,
    `area_name_ar` VARCHAR(80) NULL,
    `address` VARCHAR(300) NULL,
    `latitude` DECIMAL(9, 6) NULL,
    `longitude` DECIMAL(9, 6) NULL,
    `location_accuracy` MEDIUMINT UNSIGNED NULL,
    `scheduled_for` DATETIME(3) NULL,
    `notes` VARCHAR(300) NULL,
    `items_subtotal` DECIMAL(10, 2) NOT NULL,
    `product_discount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `order_discount` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `order_discount_source` VARCHAR(10) NULL,
    `delivery_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `delivery_fee_waived` DECIMAL(10, 2) NULL,
    `free_delivery_reason` VARCHAR(10) NULL,
    `total` DECIMAL(10, 2) NOT NULL,
    `cancel_reason` VARCHAR(300) NULL,
    `ip` VARCHAR(45) NULL,
    `user_agent` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `confirmed_at` DATETIME(3) NULL,
    `paid_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,
    `cancelled_at` DATETIME(3) NULL,

    UNIQUE INDEX `orders_token_hash_key`(`token_hash`),
    UNIQUE INDEX `orders_idempotency_key_key`(`idempotency_key`),
    INDEX `orders_status_created_at_idx`(`status`, `created_at`),
    INDEX `orders_customer_id_created_at_idx`(`customer_id`, `created_at`),
    INDEX `orders_customer_phone_idx`(`customer_phone`),
    INDEX `orders_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER UNSIGNED NOT NULL,
    `menu_item_id` INTEGER UNSIGNED NULL,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `options_en` VARCHAR(255) NOT NULL DEFAULT '',
    `options_ar` VARCHAR(255) NOT NULL DEFAULT '',
    `unit_price` DECIMAL(10, 2) NOT NULL,
    `discount_percent` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `final_unit_price` DECIMAL(10, 2) NOT NULL,
    `qty` SMALLINT UNSIGNED NOT NULL,
    `line_total` DECIMAL(10, 2) NOT NULL,

    INDEX `order_items_order_id_idx`(`order_id`),
    INDEX `order_items_menu_item_id_idx`(`menu_item_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_events` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER UNSIGNED NOT NULL,
    `kind` ENUM('placed', 'status_changed', 'payment_started', 'payment_succeeded', 'payment_failed', 'payment_mismatch', 'switched_to_cash', 'paid_after_cancel', 'expired', 'duplicate_payment') NOT NULL,
    `from_status` ENUM('awaiting_payment', 'new', 'preparing', 'out_for_delivery', 'ready', 'completed', 'cancelled') NULL,
    `to_status` ENUM('awaiting_payment', 'new', 'preparing', 'out_for_delivery', 'ready', 'completed', 'cancelled') NULL,
    `user_id` INTEGER UNSIGNED NULL,
    `note` VARCHAR(300) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_events_order_id_created_at_idx`(`order_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_attempts` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER UNSIGNED NOT NULL,
    `provider` VARCHAR(20) NOT NULL DEFAULT 'lahza',
    `reference` VARCHAR(64) NOT NULL,
    `amount` INTEGER UNSIGNED NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'ILS',
    `status` ENUM('pending', 'success', 'failed', 'abandoned', 'mismatch') NOT NULL DEFAULT 'pending',
    `checkout_url` VARCHAR(500) NULL,
    `provider_id` VARCHAR(40) NULL,
    `gateway_response` VARCHAR(160) NULL,
    `channel` VARCHAR(30) NULL,
    `card_brand` VARCHAR(30) NULL,
    `card_last4` CHAR(4) NULL,
    `paid_at` DATETIME(3) NULL,
    `checked_at` DATETIME(3) NULL,
    `checks` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `payment_attempts_reference_key`(`reference`),
    INDEX `payment_attempts_status_created_at_idx`(`status`, `created_at`),
    INDEX `payment_attempts_order_id_idx`(`order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `product_discounts` ADD CONSTRAINT `product_discounts_menu_item_id_fkey` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_delivery_area_id_fkey` FOREIGN KEY (`delivery_area_id`) REFERENCES `delivery_areas`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_menu_item_id_fkey` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_events` ADD CONSTRAINT `order_events_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_events` ADD CONSTRAINT `order_events_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_attempts` ADD CONSTRAINT `payment_attempts_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Data ─────────────────────────────────────────────────────────────────────
-- Delivery used to be one fee and one free-delivery threshold on the shop's row.
-- Both move here before those columns go: the fee becomes the first delivery
-- area (rename it, or add more, in Settings → Delivery), and a threshold that
-- was set stays in force. On a fresh database `shop_settings` is still empty
-- and nothing is copied; the seed fills these tables instead.
INSERT INTO `order_settings` (`id`, `free_delivery_over_enabled`, `free_delivery_over`, `updated_at`)
SELECT 1, `free_delivery_above` IS NOT NULL, `free_delivery_above`, CURRENT_TIMESTAMP(3)
FROM `shop_settings` WHERE `id` = 1;

INSERT INTO `delivery_areas` (`name_en`, `name_ar`, `fee`, `active`, `sort_order`, `created_at`, `updated_at`)
SELECT 'Hebron', 'الخليل', `delivery_fee`, true, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM `shop_settings` WHERE `id` = 1;

-- AlterTable
ALTER TABLE `shop_settings` DROP COLUMN `delivery_fee`,
    DROP COLUMN `free_delivery_above`;

-- Order numbers are what people read out on the phone: start at four digits.
ALTER TABLE `orders` AUTO_INCREMENT = 1001;
