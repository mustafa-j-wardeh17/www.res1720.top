-- Branches: the shop's kitchens, which branch cooks each order, which branch
-- delivers to each area, and which branches each staff member works on.

-- AlterTable
ALTER TABLE `delivery_areas` ADD COLUMN `branch_id` INTEGER UNSIGNED NULL;

-- AlterTable
ALTER TABLE `order_events` MODIFY `kind` ENUM('placed', 'status_changed', 'payment_started', 'payment_succeeded', 'payment_failed', 'payment_mismatch', 'switched_to_cash', 'paid_after_cancel', 'expired', 'duplicate_payment', 'branch_changed') NOT NULL;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `branch_id` INTEGER UNSIGNED NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `all_branches` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `branches` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(60) NOT NULL,
    `name_en` VARCHAR(80) NOT NULL,
    `name_ar` VARCHAR(80) NOT NULL,
    `address_en` VARCHAR(255) NOT NULL,
    `address_ar` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(30) NULL,
    `whatsapp` VARCHAR(20) NULL,
    `latitude` DECIMAL(9, 6) NULL,
    `longitude` DECIMAL(9, 6) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `delivery_enabled` BOOLEAN NOT NULL DEFAULT true,
    `pickup_enabled` BOOLEAN NOT NULL DEFAULT true,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `branches_slug_key`(`slug`),
    INDEX `branches_active_sort_order_idx`(`active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_branches` (
    `user_id` INTEGER UNSIGNED NOT NULL,
    `branch_id` INTEGER UNSIGNED NOT NULL,

    INDEX `user_branches_branch_id_idx`(`branch_id`),
    PRIMARY KEY (`user_id`, `branch_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `delivery_areas_branch_id_idx` ON `delivery_areas`(`branch_id`);

-- CreateIndex
CREATE INDEX `orders_branch_id_status_created_at_idx` ON `orders`(`branch_id`, `status`, `created_at`);

-- AddForeignKey
ALTER TABLE `user_branches` ADD CONSTRAINT `user_branches_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_branches` ADD CONSTRAINT `user_branches_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `delivery_areas` ADD CONSTRAINT `delivery_areas_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- ── Backfill ────────────────────────────────────────────────────────────────
-- One first branch, with the shop's own address, takes over everything that
-- already exists: every order, every delivery area, every staff member. The
-- site behaves exactly as before until the owner opens a second branch.
INSERT INTO `branches` (`slug`, `name_en`, `name_ar`, `address_en`, `address_ar`, `sort_order`, `updated_at`)
SELECT 'main', 'Main branch', 'الفرع الرئيسي',
       COALESCE(s.`address_en`, ''), COALESCE(s.`address_ar`, ''), 0, CURRENT_TIMESTAMP(3)
FROM (SELECT 1 AS `one`) AS x
LEFT JOIN `shop_settings` AS s ON s.`id` = 1;

UPDATE `orders`
SET `branch_id` = (SELECT `id` FROM `branches` WHERE `slug` = 'main')
WHERE `branch_id` IS NULL;

UPDATE `delivery_areas`
SET `branch_id` = (SELECT `id` FROM `branches` WHERE `slug` = 'main')
WHERE `branch_id` IS NULL;

INSERT INTO `user_branches` (`user_id`, `branch_id`)
SELECT u.`id`, b.`id`
FROM `users` AS u
JOIN `branches` AS b ON b.`slug` = 'main'
WHERE u.`role` = 'staff';
