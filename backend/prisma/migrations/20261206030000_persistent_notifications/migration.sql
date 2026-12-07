-- New notifications start when the updated application begins writing events.
-- No invented historical events or browser-local read states are backfilled.
CREATE TABLE `Notification` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `recipientId` INTEGER NOT NULL,
  `orderId` INTEGER NOT NULL,
  `outlet` INTEGER NOT NULL,
  `status` ENUM('PENDING','CONFIRMED','DELIVERED','CANCELLED') NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `readAt` DATETIME(3) NULL,
  UNIQUE INDEX `Notification_recipientId_orderId_status_key` (`recipientId`,`orderId`,`status`),
  INDEX `Notification_recipientId_readAt_idx` (`recipientId`,`readAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_recipientId_fkey` FOREIGN KEY (`recipientId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
