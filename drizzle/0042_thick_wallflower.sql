ALTER TABLE `users` ADD `subscriptionInterval` varchar(20);--> statement-breakpoint
ALTER TABLE `users` ADD `subscriptionPriceCents` int;--> statement-breakpoint
ALTER TABLE `users` ADD `grandfatheredPriceCents` int;--> statement-breakpoint
ALTER TABLE `users` ADD `customSentinelAddonQuantity` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `stripeCustomSentinelAddonItemId` varchar(255);