-- Stop all app writers before deploying. Existing history has no original recipe version.
-- Freeze the catalogue at migration time, marking these rows MIGRATION (not SUBMITTED).
ALTER TABLE `OrderItem`
  ADD COLUMN `snapshotName` VARCHAR(120) NULL,
  ADD COLUMN `snapshotCapturedAt` DATETIME(3) NULL,
  ADD COLUMN `snapshotSource` ENUM('SUBMITTED','MIGRATION') NULL;

CREATE TABLE `OrderIngredientSnapshot` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `orderItemId` INTEGER NOT NULL,
  `materialId` INTEGER NOT NULL,
  `materialName` VARCHAR(120) NOT NULL,
  `quantityPerUnit` DECIMAL(14,4) NOT NULL,
  `ingredientUnit` ENUM('G','KG','ML','LITER','UNIT') NOT NULL,
  `materialUnit` ENUM('KG','LITER','UNIT') NOT NULL,
  `materialPrice` DECIMAL(12,2) NOT NULL,
  UNIQUE INDEX `OrderIngredientSnapshot_orderItemId_materialId_key` (`orderItemId`,`materialId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `OrderIngredientSnapshot` ADD CONSTRAINT `OrderIngredientSnapshot_orderItemId_fkey` FOREIGN KEY (`orderItemId`) REFERENCES `OrderItem`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- DML backfill is atomic; MySQL DDL itself is not transactional.
START TRANSACTION;
UPDATE `OrderItem` oi JOIN `Recipe` r ON r.id = oi.recipeId
SET oi.snapshotName = r.name, oi.snapshotCapturedAt = CURRENT_TIMESTAMP(3), oi.snapshotSource = 'MIGRATION';
INSERT INTO `OrderIngredientSnapshot` (`orderItemId`,`materialId`,`materialName`,`quantityPerUnit`,`ingredientUnit`,`materialUnit`,`materialPrice`)
SELECT oi.id, i.materialId, m.name, i.quantity, i.unit, m.unit, m.price
FROM `OrderItem` oi JOIN `Ingredient` i ON i.recipeId = oi.recipeId JOIN `Material` m ON m.id = i.materialId;
COMMIT;

ALTER TABLE `OrderItem`
  MODIFY COLUMN `snapshotName` VARCHAR(120) NOT NULL,
  MODIFY COLUMN `snapshotCapturedAt` DATETIME(3) NOT NULL,
  MODIFY COLUMN `snapshotSource` ENUM('SUBMITTED','MIGRATION') NOT NULL;
