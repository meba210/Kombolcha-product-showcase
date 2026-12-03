ALTER TABLE `payment`
  ADD COLUMN `chapa_reference` VARCHAR(191) NULL,
  ADD COLUMN `chapa_transaction_id` VARCHAR(191) NULL,
  ADD COLUMN `currency` VARCHAR(191) NOT NULL DEFAULT 'ETB',
  ADD COLUMN `verified_at` DATETIME(3) NULL;

UPDATE `payment`
SET `verified_at` = `payment_date`
WHERE `payment_status` = 'COMPLETED';

UPDATE `order` AS `o`
INNER JOIN `payment` AS `p` ON `p`.`order_id` = `o`.`order_id`
SET `o`.`order_status` = 'PAID'
WHERE `p`.`payment_status` = 'COMPLETED';
