CREATE TABLE `sentinel_store_listings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`customSentinelId` int NOT NULL,
	`creatorId` int NOT NULL,
	`displayName` varchar(100) NOT NULL,
	`tagline` varchar(255) NOT NULL,
	`description` text NOT NULL,
	`category` varchar(64) NOT NULL DEFAULT 'other',
	`tags` text,
	`pricingType` varchar(10) NOT NULL DEFAULT 'free',
	`priceCents` int NOT NULL DEFAULT 0,
	`status` varchar(20) NOT NULL DEFAULT 'pending',
	`reviewNote` text,
	`isFeatured` boolean NOT NULL DEFAULT false,
	`subscriberCount` int NOT NULL DEFAULT 0,
	`avgRating` varchar(5) DEFAULT '0',
	`reviewCount` int NOT NULL DEFAULT 0,
	`totalMessages` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sentinel_store_listings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sentinel_store_reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`listingId` int NOT NULL,
	`userId` int NOT NULL,
	`userName` varchar(255) NOT NULL,
	`rating` int NOT NULL,
	`reviewText` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sentinel_store_reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sentinel_store_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`listingId` int NOT NULL,
	`status` varchar(20) NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`cancelledAt` timestamp,
	CONSTRAINT `sentinel_store_subscriptions_id` PRIMARY KEY(`id`)
);
