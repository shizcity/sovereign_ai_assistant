CREATE TABLE `decision_shares` (
	`id` int AUTO_INCREMENT NOT NULL,
	`decisionId` int NOT NULL,
	`ownerUserId` int NOT NULL,
	`viewerUserId` int,
	`viewerEmail` varchar(320) NOT NULL,
	`inviteToken` varchar(64),
	`status` enum('pending','active','revoked') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`acceptedAt` timestamp,
	`revokedAt` timestamp,
	CONSTRAINT `decision_shares_id` PRIMARY KEY(`id`),
	CONSTRAINT `decision_shares_inviteToken_unique` UNIQUE(`inviteToken`),
	CONSTRAINT `uq_decision_shares_decision_email` UNIQUE(`decisionId`,`viewerEmail`)
);
--> statement-breakpoint
CREATE INDEX `idx_decision_shares_decision_status` ON `decision_shares` (`decisionId`,`status`);--> statement-breakpoint
CREATE INDEX `idx_decision_shares_viewer_status` ON `decision_shares` (`viewerUserId`,`status`);