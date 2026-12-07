ALTER TABLE `users` ADD `roundTablesUsedThisMonth` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `roundTablesUsageResetAt` timestamp;