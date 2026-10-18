CREATE TABLE `glow_agent_context_packs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` varchar(600),
	`content` text NOT NULL,
	`isEnabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `glow_agent_context_packs_id` PRIMARY KEY(`id`),
	CONSTRAINT `glow_agent_context_packs_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `glow_agent_memories` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(120) NOT NULL,
	`content` text NOT NULL,
	`category` varchar(32) NOT NULL DEFAULT 'note',
	`isEnabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `glow_agent_memories_id` PRIMARY KEY(`id`),
	CONSTRAINT `glow_agent_memories_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE INDEX `idx_glow_agent_context_packs_user_enabled` ON `glow_agent_context_packs` (`userId`,`isEnabled`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_context_packs_uuid` ON `glow_agent_context_packs` (`uuid`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_memories_user_enabled` ON `glow_agent_memories` (`userId`,`isEnabled`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_memories_uuid` ON `glow_agent_memories` (`uuid`);