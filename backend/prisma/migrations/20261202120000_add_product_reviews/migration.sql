CREATE TABLE `productreview` (
  `review_id` INTEGER NOT NULL AUTO_INCREMENT,
  `product_id` INTEGER NOT NULL,
  `buyer_id` INTEGER NOT NULL,
  `rating` INTEGER NOT NULL,
  `comment` VARCHAR(1000) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `productreview_product_id_buyer_id_key` (`product_id`, `buyer_id`),
  INDEX `productreview_buyer_id_idx` (`buyer_id`),
  PRIMARY KEY (`review_id`),
  CONSTRAINT `productreview_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `product` (`product_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `productreview_buyer_id_fkey` FOREIGN KEY (`buyer_id`) REFERENCES `buyer` (`buyer_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
