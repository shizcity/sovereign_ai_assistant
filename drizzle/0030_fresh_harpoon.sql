CREATE INDEX `idx_conversations_userId` ON `conversations` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_messages_conversationId` ON `messages` (`conversationId`);