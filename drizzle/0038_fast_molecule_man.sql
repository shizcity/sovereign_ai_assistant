CREATE TABLE `anonymous_trial_usage` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ipHash` varchar(64) NOT NULL,
	`windowStartedAt` timestamp NOT NULL,
	`usageCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `anonymous_trial_usage_id` PRIMARY KEY(`id`),
	CONSTRAINT `anonymous_trial_usage_ipHash_unique` UNIQUE(`ipHash`)
);
