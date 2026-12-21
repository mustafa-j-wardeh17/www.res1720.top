-- How many visits reached each step of the way to an order, per day.
-- Aggregate counts only: nothing about the visitor is stored.

-- CreateTable
CREATE TABLE `funnel_days` (
    `day` DATE NOT NULL,
    `step` ENUM('visit', 'view', 'add', 'checkout') NOT NULL,
    `count` INTEGER UNSIGNED NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`, `step`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
