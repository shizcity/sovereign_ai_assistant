CREATE TABLE `round_table_usage` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int,
	`trialId` varchar(64),
	`userId` int,
	`isAnonymous` boolean NOT NULL DEFAULT false,
	`callType` varchar(40) NOT NULL,
	`sentinelId` int,
	`round` int NOT NULL DEFAULT 0,
	`promptTokens` int NOT NULL DEFAULT 0,
	`completionTokens` int NOT NULL DEFAULT 0,
	`totalTokens` int NOT NULL DEFAULT 0,
	`latencyMs` int NOT NULL DEFAULT 0,
	`model` varchar(100) NOT NULL,
	`tokenSource` enum('provider','estimated') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `round_table_usage_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `messages` ADD `tokenSource` enum('provider','estimated') DEFAULT 'provider';--> statement-breakpoint
ALTER TABLE `round_table_sessions` ADD `totalInputTokens` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `round_table_sessions` ADD `totalOutputTokens` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `round_table_sessions` ADD `totalTokens` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `round_table_sessions` ADD `callCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `round_table_sessions` ADD `tokenSource` enum('provider','estimated') DEFAULT 'provider' NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_round_table_usage_sessionId` ON `round_table_usage` (`sessionId`);--> statement-breakpoint
CREATE INDEX `idx_round_table_usage_trialId` ON `round_table_usage` (`trialId`);--> statement-breakpoint
CREATE INDEX `idx_round_table_usage_createdAt` ON `round_table_usage` (`createdAt`);