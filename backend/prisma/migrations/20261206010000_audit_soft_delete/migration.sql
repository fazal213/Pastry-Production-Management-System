-- Preserve all existing production records. Add the replacement index before dropping the old one (foreign key).
ALTER TABLE `Production`
  ADD COLUMN `activeSlot` INTEGER NULL DEFAULT 1,
  ADD COLUMN `deletedAt` DATETIME(3) NULL,
  ADD COLUMN `deletedBy` INTEGER NULL,
  ADD COLUMN `deletionReason` VARCHAR(240) NULL,
  ADD UNIQUE INDEX `Production_recipeId_date_outlet_activeSlot_key` (`recipeId`,`date`,`outlet`,`activeSlot`);
ALTER TABLE `Production` DROP INDEX `Production_recipeId_date_outlet_key`;
CREATE TABLE `AuditLog` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `actorId` INTEGER NOT NULL,
  `actorName` VARCHAR(120) NOT NULL,
  `action` VARCHAR(40) NOT NULL,
  `entity` VARCHAR(40) NOT NULL,
  `entityId` INTEGER NOT NULL,
  `details` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `AuditLog_entity_entityId_idx` (`entity`,`entityId`),
  INDEX `AuditLog_createdAt_idx` (`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
