ALTER TABLE `glow_agent_runs` ADD `parentRunId` int;--> statement-breakpoint
CREATE INDEX `idx_glow_agent_runs_parentRunId` ON `glow_agent_runs` (`parentRunId`);