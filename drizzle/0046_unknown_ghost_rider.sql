CREATE TABLE `decision_actions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`decisionId` int NOT NULL,
	`description` varchar(500) NOT NULL,
	`status` enum('open','completed','cancelled') NOT NULL DEFAULT 'open',
	`dueAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `decision_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `decision_options` (
	`id` int AUTO_INCREMENT NOT NULL,
	`decisionId` int NOT NULL,
	`label` varchar(180) NOT NULL,
	`description` text,
	`pros` json,
	`cons` json,
	`riskLevel` enum('low','medium','high'),
	`sortOrder` int NOT NULL DEFAULT 0,
	`source` enum('user','council','user_and_council') NOT NULL DEFAULT 'user',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `decision_options_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `decision_reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`decisionId` int NOT NULL,
	`reviewType` enum('scheduled','manual','action_completed') NOT NULL,
	`outcome` text NOT NULL,
	`result` enum('better','as_expected','worse','unclear'),
	`lesson` text,
	`confidenceAfter` float,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `decision_reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `decisions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(180) NOT NULL,
	`question` text NOT NULL,
	`context` text,
	`decisionType` varchar(48),
	`status` enum('draft','deliberating','brief_ready','decided','in_progress','review_due','completed','archived') NOT NULL DEFAULT 'draft',
	`deadlineAt` timestamp,
	`recommendation` text,
	`recommendationOptionId` int,
	`confidenceScore` float,
	`minorityOpinion` text,
	`keyRisks` json,
	`tradeoffs` json,
	`briefJson` json,
	`briefVersion` int NOT NULL DEFAULT 1,
	`chosenOptionId` int,
	`choiceReason` text,
	`nextReviewAt` timestamp,
	`expectedOutcome` text,
	`actualOutcome` text,
	`learningSummary` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`decidedAt` timestamp,
	`completedAt` timestamp,
	`archivedAt` timestamp,
	CONSTRAINT `decisions_id` PRIMARY KEY(`id`),
	CONSTRAINT `decisions_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
ALTER TABLE `round_table_sessions` ADD `decisionId` int;--> statement-breakpoint
CREATE INDEX `idx_decision_actions_decision_status` ON `decision_actions` (`decisionId`,`status`);--> statement-breakpoint
CREATE INDEX `idx_decision_actions_due` ON `decision_actions` (`status`,`dueAt`);--> statement-breakpoint
CREATE INDEX `idx_decision_options_decision_order` ON `decision_options` (`decisionId`,`sortOrder`);--> statement-breakpoint
CREATE INDEX `idx_decision_reviews_decision_created` ON `decision_reviews` (`decisionId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_decisions_user_status_updated` ON `decisions` (`userId`,`status`,`updatedAt`);--> statement-breakpoint
CREATE INDEX `idx_decisions_user_review` ON `decisions` (`userId`,`status`,`nextReviewAt`);--> statement-breakpoint
CREATE INDEX `idx_decisions_user_created` ON `decisions` (`userId`,`createdAt`);