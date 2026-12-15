CREATE TABLE `user_nudge_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`reasonKey` varchar(40) NOT NULL,
	`eventType` enum('shown','clicked','dismissed') NOT NULL,
	`actionType` varchar(40),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `user_nudge_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_nudge_reasons` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`reasonKey` varchar(40) NOT NULL,
	`shownAt` timestamp,
	`dismissedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `user_nudge_reasons_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `lastNudgeShownAt` timestamp;--> statement-breakpoint
CREATE INDEX `idx_user_nudge_events_user_created` ON `user_nudge_events` (`userId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_user_nudge_events_user_reason` ON `user_nudge_events` (`userId`,`reasonKey`);--> statement-breakpoint
CREATE INDEX `idx_user_nudge_reasons_user_reason` ON `user_nudge_reasons` (`userId`,`reasonKey`);