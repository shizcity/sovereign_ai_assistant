CREATE TABLE `glow_agent_sources` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`runId` int NOT NULL,
	`stepId` int,
	`position` int NOT NULL,
	`citationKey` varchar(16) NOT NULL,
	`title` varchar(500) NOT NULL,
	`url` varchar(2048) NOT NULL,
	`domain` varchar(255) NOT NULL,
	`excerpt` text,
	`sourceType` varchar(48) NOT NULL DEFAULT 'web_search',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `glow_agent_sources_id` PRIMARY KEY(`id`),
	CONSTRAINT `glow_agent_sources_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE INDEX `idx_glow_agent_sources_run_position` ON `glow_agent_sources` (`runId`,`position`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_sources_uuid` ON `glow_agent_sources` (`uuid`);