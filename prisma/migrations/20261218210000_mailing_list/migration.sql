-- The mailing list: newsletter subscribers, and every email sent to all of them
-- (new products and announcements). A console permission to manage it.
-- AlterTable
ALTER TABLE `user_permissions`
    MODIFY `resource` ENUM('orders', 'customers', 'products', 'categories', 'customization', 'subscribers') NOT NULL;

-- CreateTable
CREATE TABLE `subscribers` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(190) NOT NULL,
    `locale` VARCHAR(2) NOT NULL DEFAULT 'en',
    `status` ENUM('active', 'unsubscribed') NOT NULL DEFAULT 'active',
    `source` VARCHAR(40) NULL,
    `ip` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `unsubscribed_at` DATETIME(3) NULL,

    UNIQUE INDEX `subscribers_email_key`(`email`),
    INDEX `subscribers_status_id_idx`(`status`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mail_campaigns` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `kind` ENUM('product', 'announcement') NOT NULL,
    `product_id` INTEGER UNSIGNED NULL,
    `subject_en` VARCHAR(160) NOT NULL,
    `subject_ar` VARCHAR(160) NOT NULL,
    `body_en` TEXT NOT NULL,
    `body_ar` TEXT NOT NULL,
    `image_path` VARCHAR(255) NULL,
    `link_href` VARCHAR(500) NULL,
    `link_label_en` VARCHAR(60) NULL,
    `link_label_ar` VARCHAR(60) NULL,
    `status` ENUM('sending', 'done', 'failed') NOT NULL DEFAULT 'sending',
    `recipients` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `sent` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `failed` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `cursor` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `created_by_id` INTEGER UNSIGNED NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finished_at` DATETIME(3) NULL,

    UNIQUE INDEX `mail_campaigns_product_id_key`(`product_id`),
    INDEX `mail_campaigns_status_updated_at_idx`(`status`, `updated_at`),
    INDEX `mail_campaigns_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `mail_campaigns` ADD CONSTRAINT `mail_campaigns_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- ── Data ─────────────────────────────────────────────────────────────────────
-- The contact form now emails the shop instead of opening WhatsApp. Its button
-- still said so; a label the owner already changed is left alone.
UPDATE `page_buttons` AS `button`
JOIN `page_sections` AS `section` ON `section`.`id` = `button`.`section_id`
SET `button`.`label_en` = 'SEND MESSAGE',
    `button`.`label_ar` = 'أرسل الرسالة',
    `button`.`icon` = 'mail'
WHERE `section`.`page` = 'contact' AND `section`.`key` = 'form'
  AND `button`.`label_en` = 'SEND ON WHATSAPP';
