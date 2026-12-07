-- Additive migration: existing accounts remain active and no records are removed.
ALTER TABLE `User`
  ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `lastLoginAt` DATETIME(3) NULL,
  ADD COLUMN `deactivatedAt` DATETIME(3) NULL;
CREATE TABLE `Invitation` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(190) NOT NULL,
  `outlet` INTEGER NOT NULL,
  `tokenHash` CHAR(64) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expiresAt` DATETIME(3) NOT NULL,
  `usedAt` DATETIME(3) NULL,
  `revokedAt` DATETIME(3) NULL,
  UNIQUE INDEX `Invitation_email_key` (`email`),
  UNIQUE INDEX `Invitation_tokenHash_key` (`tokenHash`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
