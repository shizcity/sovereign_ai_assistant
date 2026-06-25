ALTER TABLE `conversations` ADD `uuid` varchar(36) NOT NULL;--> statement-breakpoint
ALTER TABLE `conversations` ADD CONSTRAINT `conversations_uuid_unique` UNIQUE(`uuid`);--> statement-breakpoint
CREATE INDEX `idx_conversations_uuid` ON `conversations` (`uuid`);