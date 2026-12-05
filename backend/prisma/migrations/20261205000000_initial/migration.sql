-- Initial schema for an EMPTY development database. Do not apply over another team's schema.
CREATE TABLE `User` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `name` VARCHAR(120) NOT NULL,
 `email` VARCHAR(190) NOT NULL, `passwordHash` VARCHAR(191) NOT NULL,
 `googleSub` VARCHAR(190) NULL, `role` ENUM('ADMIN','CLERK') NOT NULL,
 `outlet` INTEGER NULL, `tokenVersion` INTEGER NOT NULL DEFAULT 0,
 `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE INDEX `User_email_key`(`email`), UNIQUE INDEX `User_googleSub_key`(`googleSub`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `PasswordReset` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `tokenHash` CHAR(64) NOT NULL,
 `userId` INTEGER NOT NULL, `expiresAt` DATETIME(3) NOT NULL, `usedAt` DATETIME(3) NULL,
 UNIQUE INDEX `PasswordReset_tokenHash_key`(`tokenHash`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `Material` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `name` VARCHAR(120) NOT NULL,
 `price` DECIMAL(12,2) NOT NULL, `unit` ENUM('KG','LITER','UNIT') NOT NULL,
 UNIQUE INDEX `Material_name_key`(`name`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `Recipe` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `name` VARCHAR(120) NOT NULL,
 UNIQUE INDEX `Recipe_name_key`(`name`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `Ingredient` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `recipeId` INTEGER NOT NULL,
 `materialId` INTEGER NOT NULL, `quantity` DECIMAL(14,4) NOT NULL,
 `unit` ENUM('G','KG','ML','LITER','UNIT') NOT NULL,
 UNIQUE INDEX `Ingredient_recipeId_materialId_key`(`recipeId`,`materialId`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `Order` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `outlet` INTEGER NOT NULL,
 `date` DATE NOT NULL, `status` ENUM('PENDING','CONFIRMED','DELIVERED','CANCELLED') NOT NULL DEFAULT 'PENDING',
 `userId` INTEGER NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 `updatedAt` DATETIME(3) NOT NULL,
 UNIQUE INDEX `Order_outlet_date_key`(`outlet`,`date`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `OrderItem` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `orderId` INTEGER NOT NULL,
 `recipeId` INTEGER NOT NULL, `quantity` INTEGER NOT NULL,
 UNIQUE INDEX `OrderItem_orderId_recipeId_key`(`orderId`,`recipeId`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `Production` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `recipeId` INTEGER NOT NULL,
 `date` DATE NOT NULL, `outlet` INTEGER NOT NULL, `produced` INTEGER NOT NULL,
 `wasted` INTEGER NOT NULL, `reason` VARCHAR(120) NULL, `unitCost` DECIMAL(12,2) NOT NULL,
 INDEX `Production_date_idx`(`date`), UNIQUE INDEX `Production_recipeId_date_outlet_key`(`recipeId`,`date`,`outlet`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `PasswordReset` ADD CONSTRAINT `PasswordReset_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Ingredient` ADD CONSTRAINT `Ingredient_recipeId_fkey` FOREIGN KEY (`recipeId`) REFERENCES `Recipe`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Ingredient` ADD CONSTRAINT `Ingredient_materialId_fkey` FOREIGN KEY (`materialId`) REFERENCES `Material`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Order` ADD CONSTRAINT `Order_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_recipeId_fkey` FOREIGN KEY (`recipeId`) REFERENCES `Recipe`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `Production` ADD CONSTRAINT `Production_recipeId_fkey` FOREIGN KEY (`recipeId`) REFERENCES `Recipe`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
