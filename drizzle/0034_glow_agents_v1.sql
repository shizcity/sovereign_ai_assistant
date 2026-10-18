CREATE TABLE `glow_agent_artifacts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`runId` int NOT NULL,
	`type` varchar(48) NOT NULL DEFAULT 'report',
	`title` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`mimeType` varchar(100) NOT NULL DEFAULT 'text/markdown',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `glow_agent_artifacts_id` PRIMARY KEY(`id`),
	CONSTRAINT `glow_agent_artifacts_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `glow_agent_run_steps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`runId` int NOT NULL,
	`stepNumber` int NOT NULL,
	`type` varchar(48) NOT NULL,
	`title` varchar(160) NOT NULL,
	`status` enum('pending','running','completed','failed','cancelled') NOT NULL DEFAULT 'pending',
	`input` text,
	`output` text,
	`sources` text,
	`sentinelId` int,
	`sentinelName` varchar(100),
	`model` varchar(100),
	`promptTokens` int NOT NULL DEFAULT 0,
	`completionTokens` int NOT NULL DEFAULT 0,
	`totalTokens` int NOT NULL DEFAULT 0,
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `glow_agent_run_steps_id` PRIMARY KEY(`id`),
	CONSTRAINT `glow_agent_run_steps_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `glow_agent_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`agentId` int,
	`templateId` varchar(80) NOT NULL,
	`title` varchar(255) NOT NULL,
	`goal` text NOT NULL,
	`context` text,
	`status` enum('queued','planning','running','awaiting_review','completed','failed','cancelled') NOT NULL DEFAULT 'queued',
	`currentStep` varchar(160) NOT NULL DEFAULT 'Ready to start',
	`inputSnapshot` text NOT NULL,
	`result` text,
	`errorMessage` text,
	`model` varchar(100) NOT NULL DEFAULT 'gemini-3.1-pro-preview',
	`startedAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `glow_agent_runs_id` PRIMARY KEY(`id`),
	CONSTRAINT `glow_agent_runs_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `glow_agents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`templateId` varchar(80) NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text NOT NULL,
	`systemPrompt` text NOT NULL,
	`enabledTools` text NOT NULL,
	`defaultSentinelSlugs` text NOT NULL,
	`memoryMode` enum('none','run_only') NOT NULL DEFAULT 'run_only',
	`isArchived` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `glow_agents_id` PRIMARY KEY(`id`),
	CONSTRAINT `glow_agents_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE INDEX `idx_glow_agent_artifacts_runId` ON `glow_agent_artifacts` (`runId`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_artifacts_uuid` ON `glow_agent_artifacts` (`uuid`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_steps_run_order` ON `glow_agent_run_steps` (`runId`,`stepNumber`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_steps_uuid` ON `glow_agent_run_steps` (`uuid`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_runs_user_created` ON `glow_agent_runs` (`userId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_runs_uuid` ON `glow_agent_runs` (`uuid`);--> statement-breakpoint
CREATE INDEX `idx_glow_agent_runs_status` ON `glow_agent_runs` (`status`);--> statement-breakpoint
CREATE INDEX `idx_glow_agents_userId` ON `glow_agents` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_glow_agents_uuid` ON `glow_agents` (`uuid`);