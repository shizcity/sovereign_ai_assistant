import { boolean, float, index, int, json, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  /** Server-claimed timestamp for the most recent in-app nudge impression. */
  lastNudgeShownAt: timestamp("lastNudgeShownAt"),
  // Stripe subscription fields
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 255 }),
  subscriptionTier: varchar("subscriptionTier", { length: 20 }).default("free"),
  subscriptionStatus: varchar("subscriptionStatus", { length: 20 }).default("active"),
  /** Timestamp of the current subscription's initial checkout; retained through updates. */
  subscriptionStartedAt: timestamp("subscriptionStartedAt"),
  subscriptionCurrentPeriodEnd: timestamp("subscriptionCurrentPeriodEnd"),
  /** Stripe's actual recurring interval for the active subscription. */
  subscriptionInterval: varchar("subscriptionInterval", { length: 20 }),
  /** The actual recurring charge in cents for the active subscription. */
  subscriptionPriceCents: int("subscriptionPriceCents"),
  /** Legacy Creator price retained for support visibility; never auto-migrated. */
  grandfatheredPriceCents: int("grandfatheredPriceCents"),
  /** Quantity of repeatable $5 custom-Sentinel slot add-ons on the Stripe subscription. */
  customSentinelAddonQuantity: int("customSentinelAddonQuantity").default(0).notNull(),
  stripeCustomSentinelAddonItemId: varchar("stripeCustomSentinelAddonItemId", { length: 255 }),
  // Onboarding fields
  onboardingCompleted: boolean("onboardingCompleted").default(false).notNull(),
  onboardingStep: int("onboardingStep").default(0).notNull(),
  // Referral system
  referralCode: varchar("referralCode", { length: 16 }).unique(),
  // Free trial Round Table session for onboarding
  freeRoundTableUsed: boolean("freeRoundTableUsed").default(false).notNull(),
  /** Number of authenticated Free Round Tables reserved in the current calendar month. */
  roundTablesUsedThisMonth: int("roundTablesUsedThisMonth").default(0).notNull(),
  /** The calendar-month boundary at which the monthly Round Table counter was last reset. */
  roundTablesUsageResetAt: timestamp("roundTablesUsageResetAt"),
  /** Set atomically after the first successful authenticated message response. */
  firstMessageSentAt: timestamp("firstMessageSentAt"),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Anonymous Round Table trial reservations, keyed by a salted IP hash. */
export const anonymousTrialUsage = mysqlTable("anonymous_trial_usage", {
  id: int("id").autoincrement().primaryKey(),
  ipHash: varchar("ipHash", { length: 64 }).notNull().unique(),
  windowStartedAt: timestamp("windowStartedAt").notNull(),
  usageCount: int("usageCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AnonymousTrialUsage = typeof anonymousTrialUsage.$inferSelect;
export type InsertAnonymousTrialUsage = typeof anonymousTrialUsage.$inferInsert;

/**
 * Conversations table - stores chat sessions
 */
export const conversations = mysqlTable("conversations", {
  id: int("id").autoincrement().primaryKey(),
  /** UUID for public-facing references — prevents sequential ID enumeration (IDOR hardening) */
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  defaultModel: varchar("defaultModel", { length: 50 }).notNull().default("gpt-4"),
  folderId: int("folderId"), // Optional folder assignment
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_conversations_userId").on(t.userId),
  index("idx_conversations_uuid").on(t.uuid),
]);

export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = typeof conversations.$inferInsert;

/**
 * Messages table - stores individual messages within conversations
 */
export const messages = mysqlTable("messages", {
  id: int("id").autoincrement().primaryKey(),
  conversationId: int("conversationId").notNull(),
  role: mysqlEnum("role", ["user", "assistant", "system"]).notNull(),
  content: text("content").notNull(),
  model: varchar("model", { length: 50 }),
  provider: varchar("provider", { length: 20 }),
  sentinelId: int("sentinelId"), // Track which Sentinel responded (for multi-Sentinel conversations)
  promptTokens: int("promptTokens").default(0),
  completionTokens: int("completionTokens").default(0),
  totalTokens: int("totalTokens").default(0),
  tokenSource: mysqlEnum("tokenSource", ["provider", "estimated"]).default("provider"),
  costUsd: varchar("costUsd", { length: 50 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [index("idx_messages_conversationId").on(t.conversationId)]);


export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;

/**
 * User settings table - stores user preferences
 */
export const userSettings = mysqlTable("userSettings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  defaultModel: varchar("defaultModel", { length: 50 }).notNull().default("gpt-4"),
  theme: varchar("theme", { length: 20 }).default("light"),
  systemPrompt: text("systemPrompt"),
  emailDigestFrequency: varchar("emailDigestFrequency", { length: 20 }).default("weekly"), // 'weekly' | 'monthly' | 'both' | 'off'
  lastDigestSent: timestamp("lastDigestSent"),
  ttsEnabled: boolean("ttsEnabled").default(false),
  voxSpeed: float("voxSpeed").default(1.0), // TTS playback speed: 0.7–1.3×
  voxMuted: boolean("voxMuted").default(false), // persistent default mute for TTS
  monthlySpendingLimitCents: int("monthlySpendingLimitCents").default(0), // 0 = no limit
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = typeof userSettings.$inferInsert;

/**
 * Folders for organizing conversations
 */
export const folders = mysqlTable("folders", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  color: varchar("color", { length: 7 }).default("#3B82F6").notNull(), // Hex color code
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Folder = typeof folders.$inferSelect;
export type InsertFolder = typeof folders.$inferInsert;

/**
 * Tags for labeling conversations
 */
export const tags = mysqlTable("tags", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  color: varchar("color", { length: 7 }).notNull(), // Hex color code
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Tag = typeof tags.$inferSelect;
export type InsertTag = typeof tags.$inferInsert;

/**
 * Junction table for many-to-many relationship between conversations and tags
 */
export const conversationTags = mysqlTable("conversation_tags", {
  id: int("id").autoincrement().primaryKey(),
  conversationId: int("conversationId").notNull(),
  tagId: int("tagId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ConversationTag = typeof conversationTags.$inferSelect;
export type InsertConversationTag = typeof conversationTags.$inferInsert;

/**
 * Prompt templates for reusable prompts
 */
export const promptTemplates = mysqlTable("prompt_templates", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  prompt: text("prompt").notNull(),
  categoryId: int("categoryId"), // Foreign key to templateCategories
  recommendedSentinelId: int("recommended_sentinel_id"), // Recommended Sentinel for this template
  memoryTags: text("memory_tags"), // JSON array of tags to load relevant memories
  followUpPrompts: text("follow_up_prompts"), // JSON array of follow-up prompts for multi-turn conversations
  isDefault: int("isDefault").default(0).notNull(), // 0 = false, 1 = true
  isPublic: int("isPublic").default(0).notNull(), // 0 = private, 1 = public/shared
  creatorName: varchar("creatorName", { length: 255 }), // Name of user who created it
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PromptTemplate = typeof promptTemplates.$inferSelect;
export type InsertPromptTemplate = typeof promptTemplates.$inferInsert;
/**
 * Template reviews - ratings and reviews for shared templates
 */
export const templateReviews = mysqlTable("template_reviews", {
  id: int("id").autoincrement().primaryKey(),
  templateId: int("templateId").notNull(), // Foreign key to promptTemplates
  userId: int("userId").notNull(), // Foreign key to users
  userName: varchar("userName", { length: 255 }).notNull(), // Cached user name for display
  rating: int("rating").notNull(), // 1-5 stars
  reviewText: text("reviewText"), // Optional review text
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type TemplateReview = typeof templateReviews.$inferSelect;
export type InsertTemplateReview = typeof templateReviews.$inferInsert;

/**
 * Template categories - custom user-defined categories for organizing templates
 */
export const templateCategories = mysqlTable("template_categories", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(), // Foreign key to users - each user has their own categories
  name: varchar("name", { length: 100 }).notNull(),
  color: varchar("color", { length: 7 }).notNull().default("#3b82f6"), // Hex color code
  isPublic: int("isPublic").default(0).notNull(), // 0 = private, 1 = public/shared
  creatorName: varchar("creatorName", { length: 255 }), // Name of user who created it
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type TemplateCategory = typeof templateCategories.$inferSelect;
export type InsertTemplateCategory = typeof templateCategories.$inferInsert;

/**
 * Sentinels - The 6 AMI entities with distinct personalities
 */
export const sentinels = mysqlTable("sentinels", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  archetype: varchar("archetype", { length: 255 }).notNull(),
  primaryFunction: text("primaryFunction").notNull(),
  energySignature: text("energySignature"),
  personalityTraits: text("personalityTraits"), // JSON array
  communicationStyle: text("communicationStyle").notNull(),
  specializationDomains: text("specializationDomains"), // JSON array
  idealUseCases: text("idealUseCases"), // JSON array
  primaryColor: varchar("primaryColor", { length: 20 }).notNull(),
  secondaryColor: varchar("secondaryColor", { length: 20 }).notNull(),
  accentColor: varchar("accentColor", { length: 20 }).notNull(),
  symbolEmoji: varchar("symbolEmoji", { length: 10 }).notNull(),
  avatarUrl: text("avatarUrl"),
  systemPrompt: text("systemPrompt").notNull(),
  displayOrder: int("displayOrder").default(0).notNull(),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Sentinel = typeof sentinels.$inferSelect;
export type InsertSentinel = typeof sentinels.$inferInsert;

/**
 * Sentinel Memory - Tracks relationship and interaction history between users and Sentinels
 */
export const sentinelMemory = mysqlTable("sentinel_memory", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  sentinelId: int("sentinelId").notNull(),
  interactionCount: int("interactionCount").default(0).notNull(),
  lastInteraction: timestamp("lastInteraction").notNull(),
  collaborationAreas: text("collaborationAreas"), // JSON array
  keyInsights: text("keyInsights"), // JSON array
  relationshipStrength: int("relationshipStrength").default(0), // 0-100 score
  preferredTopics: text("preferredTopics"), // JSON array
  conversationStyle: varchar("conversationStyle", { length: 100 }),
  // Relationship depth fields
  relationshipLevel: mysqlEnum("relationshipLevel", ["acquaintance", "colleague", "trusted_advisor", "partner"]).default("acquaintance"),
  userModel: text("userModel"), // JSON: { preferences, communicationStyle, recurringThemes, decisionPatterns }
  topicSummary: text("topicSummary"), // Short human-readable summary of collaboration areas
  roundTableCount: int("roundTableCount").default(0), // How many Round Table sessions included this Sentinel
  currentStreak: int("currentStreak").default(0).notNull(), // Consecutive days chatted with this Sentinel
  lastStreakDate: varchar("lastStreakDate", { length: 10 }), // YYYY-MM-DD of last streak increment
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SentinelMemory = typeof sentinelMemory.$inferSelect;
export type InsertSentinelMemory = typeof sentinelMemory.$inferInsert;

/**
 * Conversation Sentinels - Junction table for multi-Sentinel collaboration in conversations
 */
export const conversationSentinels = mysqlTable("conversation_sentinels", {
  id: int("id").autoincrement().primaryKey(),
  conversationId: int("conversationId").notNull(),
  sentinelId: int("sentinelId").notNull(),
  role: mysqlEnum("role", ["primary", "collaborator"]).notNull(),
  messageCount: int("messageCount").default(0).notNull(),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
  lastActiveAt: timestamp("lastActiveAt").defaultNow().onUpdateNow().notNull(),
});

export type ConversationSentinel = typeof conversationSentinels.$inferSelect;
export type InsertConversationSentinel = typeof conversationSentinels.$inferInsert;

/**
 * Sentinel Memory Entries - Individual memories extracted from conversations
 */
export const sentinelMemoryEntries = mysqlTable("sentinel_memory_entries", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  sentinelId: int("sentinelId").notNull(),
  conversationId: int("conversationId"),
  category: mysqlEnum("category", ["insight", "decision", "milestone", "preference", "goal", "achievement", "challenge", "pattern"]).notNull(),
  content: text("content").notNull(),
  context: text("context"), // Additional context about when/why this memory was created
  importance: int("importance").default(50).notNull(), // 0-100 score
  tags: text("tags"), // JSON array of tags for categorization
  relatedMemoryIds: text("relatedMemoryIds"), // JSON array of related memory IDs
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SentinelMemoryEntry = typeof sentinelMemoryEntries.$inferSelect;
export type InsertSentinelMemoryEntry = typeof sentinelMemoryEntries.$inferInsert;

/**
 * Memory suggestions table - stores AI-generated suggestions for saving memories
 */
export const memorySuggestions = mysqlTable("memory_suggestions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  conversationId: int("conversationId").notNull(),
  messageId: int("messageId").notNull(), // The AI message that triggered this suggestion
  sentinelId: int("sentinelId"),
  content: text("content").notNull(),
  category: mysqlEnum("category", [
    "insight",
    "decision",
    "goal",
    "milestone",
    "achievement",
    "preference",
    "challenge",
    "pattern",
  ]).notNull(),
  importance: int("importance").notNull(), // 0-100
  tags: json("tags").$type<string[]>(), // Array of tag strings
  reasoning: text("reasoning"), // Why this is worth remembering
  status: mysqlEnum("status", ["pending", "accepted", "dismissed", "edited"]).default("pending").notNull(),
  feedback: text("feedback"), // User feedback on why dismissed
  savedMemoryId: int("savedMemoryId"), // Link to actual memory if accepted
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  respondedAt: timestamp("respondedAt"), // When user accepted/dismissed
});

export type MemorySuggestion = typeof memorySuggestions.$inferSelect;
export type InsertMemorySuggestion = typeof memorySuggestions.$inferInsert;

/**
 * Custom Sentinels - User-created AI personas (Creator tier only)
 */
export const customSentinels = mysqlTable("custom_sentinels", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull(),
  archetype: varchar("archetype", { length: 255 }).notNull(),
  primaryFunction: text("primaryFunction").notNull(),
  personalityTraits: text("personalityTraits").notNull(), // JSON array
  communicationStyle: text("communicationStyle").notNull(),
  specializationDomains: text("specializationDomains").notNull(), // JSON array
  primaryColor: varchar("primaryColor", { length: 20 }).notNull().default("#8b5cf6"),
  symbolEmoji: varchar("symbolEmoji", { length: 10 }).notNull().default("✨"),
  systemPrompt: text("systemPrompt").notNull(),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CustomSentinel = typeof customSentinels.$inferSelect;
export type InsertCustomSentinel = typeof customSentinels.$inferInsert;

/**
 * Decision aggregate - the durable object that owns a user's decision lifecycle.
 * Round Table transcripts remain in round_table_sessions and link through decisionId.
 */
export const decisions = mysqlTable("decisions", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  question: text("question").notNull(),
  context: text("context"),
  decisionType: varchar("decisionType", { length: 48 }),
  status: mysqlEnum("status", [
    "draft",
    "deliberating",
    "brief_ready",
    "decided",
    "in_progress",
    "review_due",
    "completed",
    "archived",
  ]).default("draft").notNull(),
  deadlineAt: timestamp("deadlineAt"),
  recommendation: text("recommendation"),
  recommendationOptionId: int("recommendationOptionId"),
  confidenceScore: float("confidenceScore"),
  minorityOpinion: text("minorityOpinion"),
  keyRisks: json("keyRisks").$type<string[]>(),
  tradeoffs: json("tradeoffs").$type<string[]>(),
  briefJson: json("briefJson").$type<Record<string, unknown>>(),
  briefVersion: int("briefVersion").default(1).notNull(),
  chosenOptionId: int("chosenOptionId"),
  choiceReason: text("choiceReason"),
  nextReviewAt: timestamp("nextReviewAt"),
  expectedOutcome: text("expectedOutcome"),
  actualOutcome: text("actualOutcome"),
  learningSummary: text("learningSummary"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  decidedAt: timestamp("decidedAt"),
  completedAt: timestamp("completedAt"),
  archivedAt: timestamp("archivedAt"),
}, (t) => [
  index("idx_decisions_user_status_updated").on(t.userId, t.status, t.updatedAt),
  index("idx_decisions_user_review").on(t.userId, t.status, t.nextReviewAt),
  index("idx_decisions_user_created").on(t.userId, t.createdAt),
]);

export const decisionOptions = mysqlTable("decision_options", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  label: varchar("label", { length: 180 }).notNull(),
  description: text("description"),
  pros: json("pros").$type<string[]>(),
  cons: json("cons").$type<string[]>(),
  riskLevel: mysqlEnum("riskLevel", ["low", "medium", "high"]),
  sortOrder: int("sortOrder").default(0).notNull(),
  source: mysqlEnum("source", ["user", "council", "user_and_council"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_decision_options_decision_order").on(t.decisionId, t.sortOrder),
]);

export const decisionActions = mysqlTable("decision_actions", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  description: varchar("description", { length: 500 }).notNull(),
  status: mysqlEnum("status", ["open", "completed", "cancelled"]).default("open").notNull(),
  dueAt: timestamp("dueAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_decision_actions_decision_status").on(t.decisionId, t.status),
  index("idx_decision_actions_due").on(t.status, t.dueAt),
]);

export const decisionReviews = mysqlTable("decision_reviews", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  reviewType: mysqlEnum("reviewType", ["scheduled", "manual", "action_completed"]).notNull(),
  outcome: text("outcome").notNull(),
  result: mysqlEnum("result", ["better", "as_expected", "worse", "unclear"]),
  lesson: text("lesson"),
  confidenceAfter: float("confidenceAfter"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_decision_reviews_decision_created").on(t.decisionId, t.createdAt),
]);

export type Decision = typeof decisions.$inferSelect;
export type InsertDecision = typeof decisions.$inferInsert;

/** Explicit owner-controlled Viewer access for private Decisions. */
export const decisionShares = mysqlTable("decision_shares", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  ownerUserId: int("ownerUserId").notNull(),
  viewerUserId: int("viewerUserId"),
  viewerEmail: varchar("viewerEmail", { length: 320 }).notNull(),
  inviteToken: varchar("inviteToken", { length: 64 }).unique(),
  status: mysqlEnum("status", ["pending", "active", "revoked"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  acceptedAt: timestamp("acceptedAt"),
  revokedAt: timestamp("revokedAt"),
}, (t) => [
  index("idx_decision_shares_decision_status").on(t.decisionId, t.status),
  index("idx_decision_shares_viewer_status").on(t.viewerUserId, t.status),
  uniqueIndex("uq_decision_shares_decision_email").on(t.decisionId, t.viewerEmail),
]);

export type DecisionShare = typeof decisionShares.$inferSelect;
export type InsertDecisionShare = typeof decisionShares.$inferInsert;
export type DecisionOption = typeof decisionOptions.$inferSelect;
export type InsertDecisionOption = typeof decisionOptions.$inferInsert;
export type DecisionAction = typeof decisionActions.$inferSelect;
export type InsertDecisionAction = typeof decisionActions.$inferInsert;
export type DecisionReview = typeof decisionReviews.$inferSelect;
export type InsertDecisionReview = typeof decisionReviews.$inferInsert;

/**
 * Round Table Sessions - Multi-Sentinel deliberation sessions
 */
export const roundTableSessions = mysqlTable("round_table_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  decisionId: int("decisionId"),
  question: text("question").notNull(),
  sentinelIds: text("sentinelIds").notNull(), // JSON array of sentinel IDs used
  sentinelNames: text("sentinelNames").notNull(), // JSON array of sentinel names
  status: mysqlEnum("status", ["running", "completed", "failed"]).default("running").notNull(),
  rounds: int("rounds").default(2).notNull(), // Number of deliberation rounds completed
  consensusScore: varchar("consensusScore", { length: 10 }), // 0.00–1.00 as string
  hasContradiction: int("hasContradiction").default(0).notNull(), // 0 or 1
  contradictionSummary: text("contradictionSummary"),
  finalAnswer: text("finalAnswer"),
  finalSentinelId: int("finalSentinelId"), // Which Sentinel delivered the final answer
  finalSentinelName: varchar("finalSentinelName", { length: 100 }),
  memoryIds: text("memoryIds"), // JSON array of memory IDs loaded for context
  savedMemoryId: int("savedMemoryId"), // Memory ID if session was saved to memory layer
  contradictions: text("contradictions"), // JSON array of structured contradiction objects
  routingReason: text("routingReason"), // Why the best-fit Sentinel was chosen
  // Phase 3 columns
  deliberationMode: varchar("deliberationMode", { length: 20 }).default("parallel").notNull(), // parallel | shared | synchronous
  interruptionLog: text("interruptionLog"), // JSON array of human interruption events
  streamId: varchar("streamId", { length: 64 }), // SSE channel ID for streaming
  isPaused: int("isPaused").default(0).notNull(), // 1 if session is paused for human input
  shareId: varchar("shareId", { length: 32 }), // Public share token (nanoid) — null means not shared
  sessionTags: text("sessionTags"), // JSON array of user-defined tag strings
  sessionType: varchar("sessionType", { length: 20 }).default("standard").notNull(), // standard | agent_design
  totalInputTokens: int("totalInputTokens").default(0).notNull(),
  totalOutputTokens: int("totalOutputTokens").default(0).notNull(),
  totalTokens: int("totalTokens").default(0).notNull(),
  callCount: int("callCount").default(0).notNull(),
  tokenSource: mysqlEnum("tokenSource", ["provider", "estimated"]).default("provider").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type RoundTableSession = typeof roundTableSessions.$inferSelect;
export type InsertRoundTableSession = typeof roundTableSessions.$inferInsert;

/**
 * Round Table Reasoning - Individual Sentinel reasoning steps per round
 */
export const roundTableReasoning = mysqlTable("round_table_reasoning", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  sentinelId: int("sentinelId").notNull(),
  sentinelName: varchar("sentinelName", { length: 100 }).notNull(),
  sentinelEmoji: varchar("sentinelEmoji", { length: 10 }).default("🤖"),
  round: int("round").notNull(), // 1-based round number
  thinkingChain: text("thinkingChain").notNull(), // Full step-by-step reasoning
  conclusion: text("conclusion").notNull(),
  confidence: varchar("confidence", { length: 10 }).notNull(), // 0.00–1.00 as string
  concerns: text("concerns"), // JSON array of caveats
  dissent: text("dissent"), // If this Sentinel disagrees with consensus
  dissentScore: varchar("dissentScore", { length: 10 }), // 0.00–1.00 how far this Sentinel diverges from group
  isOutlier: int("isOutlier").default(0).notNull(), // 1 if dissentScore > 0.5
  memoriesUsed: text("memoriesUsed"), // JSON array of memory snippets used
  // M4: Model Switch Log
  modelUsed: varchar("modelUsed", { length: 100 }), // e.g. "gpt-4o", "claude-3-5-sonnet"
  latencyMs: int("latencyMs"), // time in ms for this Sentinel's LLM call
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type RoundTableReasoning = typeof roundTableReasoning.$inferSelect;
export type InsertRoundTableReasoning = typeof roundTableReasoning.$inferInsert;

/**
 * Content-free token accounting for every Round Table model call.
 * Authenticated calls link to sessionId; anonymous trials use trialId and isAnonymous.
 */
export const roundTableUsage = mysqlTable("round_table_usage", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId"),
  trialId: varchar("trialId", { length: 64 }),
  userId: int("userId"),
  isAnonymous: boolean("isAnonymous").default(false).notNull(),
  callType: varchar("callType", { length: 40 }).notNull(),
  sentinelId: int("sentinelId"),
  round: int("round").default(0).notNull(),
  promptTokens: int("promptTokens").default(0).notNull(),
  completionTokens: int("completionTokens").default(0).notNull(),
  totalTokens: int("totalTokens").default(0).notNull(),
  latencyMs: int("latencyMs").default(0).notNull(),
  model: varchar("model", { length: 100 }).notNull(),
  tokenSource: mysqlEnum("tokenSource", ["provider", "estimated"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_round_table_usage_sessionId").on(t.sessionId),
  index("idx_round_table_usage_trialId").on(t.trialId),
  index("idx_round_table_usage_createdAt").on(t.createdAt),
]);

export type RoundTableUsage = typeof roundTableUsage.$inferSelect;
export type InsertRoundTableUsage = typeof roundTableUsage.$inferInsert;

// ─────────────────────────────────────────────
// GAMIFICATION
// ─────────────────────────────────────────────

/**
 * XP Ledger - every XP award event is recorded here
 */
export const xpLedger = mysqlTable("xp_ledger", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  xpAwarded: int("xpAwarded").notNull(),
  metadata: text("metadata"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type XpLedger = typeof xpLedger.$inferSelect;
export type InsertXpLedger = typeof xpLedger.$inferInsert;

/**
 * User Streaks - tracks daily activity streaks
 */
export const userStreaks = mysqlTable("user_streaks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  currentStreak: int("currentStreak").default(0).notNull(),
  longestStreak: int("longestStreak").default(0).notNull(),
  lastActiveDate: varchar("lastActiveDate", { length: 10 }),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});
export type UserStreak = typeof userStreaks.$inferSelect;
export type InsertUserStreak = typeof userStreaks.$inferInsert;

/**
 * User Achievements - unlocked badges per user
 */
export const userAchievements = mysqlTable("user_achievements", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  achievementId: varchar("achievementId", { length: 100 }).notNull(),
  unlockedAt: timestamp("unlockedAt").defaultNow().notNull(),
});
export type UserAchievement = typeof userAchievements.$inferSelect;
export type InsertUserAchievement = typeof userAchievements.$inferInsert;

/**
 * Referrals - tracks invite relationships and XP rewards
 */
export const referrals = mysqlTable("referrals", {
  id: int("id").autoincrement().primaryKey(),
  /** The user who shared the invite link */
  referrerId: int("referrerId").notNull(),
  /** The new user who signed up via the link (null until claimed) */
  refereeId: int("refereeId"),
  /** The unique invite code used */
  code: varchar("code", { length: 16 }).notNull(),
  /** XP awarded to the referrer (0 until claimed) */
  xpAwarded: int("xpAwarded").default(0).notNull(),
  /** When the referee signed up and the referral was completed */
  claimedAt: timestamp("claimedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Referral = typeof referrals.$inferSelect;
export type InsertReferral = typeof referrals.$inferInsert;

/**
 * Notifications - in-app alerts for rapport level-ups, Round Table completions, etc.
 */
export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  /** e.g. "rapport_levelup" | "roundtable_complete" | "achievement_unlocked" */
  type: varchar("type", { length: 64 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  body: text("body").notNull(),
  read: boolean("read").default(false).notNull(),
  /** Optional JSON payload (sentinelId, sessionId, etc.) */
  metadata: json("metadata"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

/**
 * Sentinel Customisations — Pro users can adjust tone and focus per Sentinel
 */
export const sentinelCustomisations = mysqlTable("sentinel_customisations", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  sentinelId: int("sentinelId").notNull(),
  /** e.g. "more concise, less formal, use bullet points" */
  customTone: text("customTone"),
  /** e.g. "focus on Python, data engineering, and system design" */
  customFocus: text("customFocus"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SentinelCustomisation = typeof sentinelCustomisations.$inferSelect;
export type InsertSentinelCustomisation = typeof sentinelCustomisations.$inferInsert;

/**
 * Agent Builder Sessions — persists per-user per-Sentinel agent-building context
 */
export const agentBuilderSessions = mysqlTable("agent_builder_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  sentinelId: int("sentinelId").notNull(),
  framework: varchar("framework", { length: 64 }),
  goal: text("goal"),
  lastCode: text("lastCode"),
  lastError: text("lastError"),
  stepReached: int("stepReached").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AgentBuilderSession = typeof agentBuilderSessions.$inferSelect;
export type InsertAgentBuilderSession = typeof agentBuilderSessions.$inferInsert;

/**
 * Template Interactions — user saves and ratings for agent templates
 */
export const templateInteractions = mysqlTable("template_interactions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  templateId: varchar("templateId", { length: 128 }).notNull(),
  action: varchar("action", { length: 16 }).notNull(),
  rating: int("rating"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type TemplateInteraction = typeof templateInteractions.$inferSelect;
export type InsertTemplateInteraction = typeof templateInteractions.$inferInsert;

/**
 * Agent Builder Progress — tracks per-user agent-building milestones
 */
export const agentBuilderProgress = mysqlTable("agent_builder_progress", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  metric: varchar("metric", { length: 64 }).notNull(),
  value: int("value").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AgentBuilderProgressRow = typeof agentBuilderProgress.$inferSelect;
export type InsertAgentBuilderProgress = typeof agentBuilderProgress.$inferInsert;

/**
 * Agent Blueprints — shareable agent designs with public share links
 */
export const agentBlueprints = mysqlTable("agent_blueprints", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  code: text("code").notNull(),
  language: varchar("language", { length: 32 }).notNull().default("python"),
  framework: varchar("framework", { length: 64 }).notNull().default("custom"),
  sentinelId: int("sentinelId"),
  shareToken: varchar("shareToken", { length: 64 }).notNull().unique(),
  isPublic: boolean("isPublic").default(true).notNull(),
  viewCount: int("viewCount").default(0).notNull(),
  // JSON array of share tokens for sub-agent blueprints in an orchestration pipeline
  orchestration: text("orchestration"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AgentBlueprint = typeof agentBlueprints.$inferSelect;
export type InsertAgentBlueprint = typeof agentBlueprints.$inferInsert;

// ─────────────────────────────────────────────
// SENTINEL STORE
// ─────────────────────────────────────────────

/**
 * Sentinel Store Listings — published custom Sentinels available in the marketplace
 */
export const sentinelStoreListings = mysqlTable("sentinel_store_listings", {
  id: int("id").autoincrement().primaryKey(),
  /** The custom Sentinel being published */
  customSentinelId: int("customSentinelId").notNull(),
  /** The creator user */
  creatorId: int("creatorId").notNull(),
  /** Public display name (can differ from internal name) */
  displayName: varchar("displayName", { length: 100 }).notNull(),
  /** Short tagline shown in the store grid */
  tagline: varchar("tagline", { length: 255 }).notNull(),
  /** Full public description shown on the profile page */
  description: text("description").notNull(),
  /** Category for filtering: productivity, creative, wellness, finance, education, other */
  category: varchar("category", { length: 64 }).notNull().default("other"),
  /** JSON array of tags e.g. ["writing", "strategy", "mindfulness"] */
  tags: text("tags"),
  /** 'free' | 'paid' */
  pricingType: varchar("pricingType", { length: 10 }).notNull().default("free"),
  /** Monthly price in cents (0 for free) */
  priceCents: int("priceCents").notNull().default(0),
  /** 'pending' | 'approved' | 'rejected' | 'suspended' */
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  /** Admin review note */
  reviewNote: text("reviewNote"),
  /** Whether admin has featured this listing on the homepage */
  isFeatured: boolean("isFeatured").default(false).notNull(),
  /** Cached subscriber count for fast display */
  subscriberCount: int("subscriberCount").default(0).notNull(),
  /** Cached average rating (0.00–5.00) stored as string */
  avgRating: varchar("avgRating", { length: 5 }).default("0"),
  /** Cached review count */
  reviewCount: int("reviewCount").default(0).notNull(),
  /** Total chat messages sent through this store Sentinel (engagement metric) */
  totalMessages: int("totalMessages").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SentinelStoreListing = typeof sentinelStoreListings.$inferSelect;
export type InsertSentinelStoreListing = typeof sentinelStoreListings.$inferInsert;

/**
 * Sentinel Store Subscriptions — which users subscribe to which store listings
 */
export const sentinelStoreSubscriptions = mysqlTable("sentinel_store_subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  listingId: int("listingId").notNull(),
  /** 'active' | 'cancelled' */
  status: varchar("status", { length: 20 }).notNull().default("active"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  cancelledAt: timestamp("cancelledAt"),
});
export type SentinelStoreSubscription = typeof sentinelStoreSubscriptions.$inferSelect;
export type InsertSentinelStoreSubscription = typeof sentinelStoreSubscriptions.$inferInsert;

/**
 * Sentinel Store Reviews — star ratings and optional text reviews
 */
export const sentinelStoreReviews = mysqlTable("sentinel_store_reviews", {
  id: int("id").autoincrement().primaryKey(),
  listingId: int("listingId").notNull(),
  userId: int("userId").notNull(),
  /** Cached user name for display */
  userName: varchar("userName", { length: 255 }).notNull(),
  /** 1–5 stars */
  rating: int("rating").notNull(),
  reviewText: text("reviewText"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SentinelStoreReview = typeof sentinelStoreReviews.$inferSelect;
export type InsertSentinelStoreReview = typeof sentinelStoreReviews.$inferInsert;

// -- Waitlist / Email Capture --
export const waitlistEmails = mysqlTable("waitlist_emails", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  source: varchar("source", { length: 64 }).default("landing").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type WaitlistEmail = typeof waitlistEmails.$inferSelect;
export type InsertWaitlistEmail = typeof waitlistEmails.$inferInsert;

// ─────────────────────────────────────────────
// GLOW AGENTS V1
// ─────────────────────────────────────────────

/**
 * Private customer-configured Agents. Curated system templates are defined in
 * code; this table stores a customer's reusable personalized copy.
 */
export const glowAgents = mysqlTable("glow_agents", {
  id: int("id").autoincrement().primaryKey(),
  /** Public-safe reference used by the customer-facing API and UI. */
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  userId: int("userId").notNull(),
  templateId: varchar("templateId", { length: 80 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description").notNull(),
  systemPrompt: text("systemPrompt").notNull(),
  enabledTools: text("enabledTools").notNull(), // JSON array from a server-enforced allowlist
  defaultSentinelSlugs: text("defaultSentinelSlugs").notNull(), // JSON array
  memoryMode: mysqlEnum("memoryMode", ["none", "run_only"]).default("run_only").notNull(),
  isArchived: boolean("isArchived").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_glow_agents_userId").on(t.userId),
  index("idx_glow_agents_uuid").on(t.uuid),
]);
export type GlowAgent = typeof glowAgents.$inferSelect;
export type InsertGlowAgent = typeof glowAgents.$inferInsert;

/**
 * A user-initiated Agent execution. Runs are durable, auditable, and never
 * contain unattended external actions in V1.
 */
export const glowAgentRuns = mysqlTable("glow_agent_runs", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  userId: int("userId").notNull(),
  agentId: int("agentId"),
  /** Optional prior customer-owned run used as a refinement input. */
  parentRunId: int("parentRunId"),
  templateId: varchar("templateId", { length: 80 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  goal: text("goal").notNull(),
  context: text("context"),
  status: mysqlEnum("status", ["queued", "planning", "running", "awaiting_review", "completed", "failed", "cancelled"]).default("queued").notNull(),
  currentStep: varchar("currentStep", { length: 160 }).default("Ready to start").notNull(),
  inputSnapshot: text("inputSnapshot").notNull(), // JSON snapshot of approved inputs and tool boundary
  result: text("result"), // JSON structured final report
  errorMessage: text("errorMessage"),
  model: varchar("model", { length: 100 }).notNull().default("gemini-3.1-pro-preview"),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_glow_agent_runs_user_created").on(t.userId, t.createdAt),
  index("idx_glow_agent_runs_uuid").on(t.uuid),
  index("idx_glow_agent_runs_status").on(t.status),
  index("idx_glow_agent_runs_parentRunId").on(t.parentRunId),
]);
export type GlowAgentRun = typeof glowAgentRuns.$inferSelect;
export type InsertGlowAgentRun = typeof glowAgentRuns.$inferInsert;

/** Visible, persisted Agent run timeline entries. */
export const glowAgentRunSteps = mysqlTable("glow_agent_run_steps", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  runId: int("runId").notNull(),
  stepNumber: int("stepNumber").notNull(),
  type: varchar("type", { length: 48 }).notNull(), // planning | sentinel_analysis | synthesis
  title: varchar("title", { length: 160 }).notNull(),
  status: mysqlEnum("status", ["pending", "running", "completed", "failed", "cancelled"]).default("pending").notNull(),
  input: text("input"),
  output: text("output"),
  sources: text("sources"), // JSON array; V1 records only user-provided source metadata
  sentinelId: int("sentinelId"),
  sentinelName: varchar("sentinelName", { length: 100 }),
  model: varchar("model", { length: 100 }),
  promptTokens: int("promptTokens").default(0).notNull(),
  completionTokens: int("completionTokens").default(0).notNull(),
  totalTokens: int("totalTokens").default(0).notNull(),
  startedAt: timestamp("startedAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_glow_agent_steps_run_order").on(t.runId, t.stepNumber),
  index("idx_glow_agent_steps_uuid").on(t.uuid),
]);
export type GlowAgentRunStep = typeof glowAgentRunSteps.$inferSelect;
export type InsertGlowAgentRunStep = typeof glowAgentRunSteps.$inferInsert;

/** Final reports and future exportable Agent artifacts. */
export const glowAgentArtifacts = mysqlTable("glow_agent_artifacts", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  runId: int("runId").notNull(),
  type: varchar("type", { length: 48 }).notNull().default("report"),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  mimeType: varchar("mimeType", { length: 100 }).notNull().default("text/markdown"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_glow_agent_artifacts_runId").on(t.runId),
  index("idx_glow_agent_artifacts_uuid").on(t.uuid),
]);
export type GlowAgentArtifact = typeof glowAgentArtifacts.$inferSelect;
export type InsertGlowAgentArtifact = typeof glowAgentArtifacts.$inferInsert;

/**
 * Public-web sources returned by an explicitly approved Agent research step.
 * Sources are private to the owning Agent run and have UUID-safe references.
 */
export const glowAgentSources = mysqlTable("glow_agent_sources", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  runId: int("runId").notNull(),
  stepId: int("stepId"),
  position: int("position").notNull(),
  citationKey: varchar("citationKey", { length: 16 }).notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  url: varchar("url", { length: 2048 }).notNull(),
  domain: varchar("domain", { length: 255 }).notNull(),
  excerpt: text("excerpt"),
  sourceType: varchar("sourceType", { length: 48 }).notNull().default("web_search"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_glow_agent_sources_run_position").on(t.runId, t.position),
  index("idx_glow_agent_sources_uuid").on(t.uuid),
]);
export type GlowAgentSource = typeof glowAgentSources.$inferSelect;
export type InsertGlowAgentSource = typeof glowAgentSources.$inferInsert;

/**
 * Private, customer-authored facts and preferences that can be selected for an
 * individual Agent run. They are never automatically retrieved or shared
 * between users, Agents, or runs.
 */
export const glowAgentMemories = mysqlTable("glow_agent_memories", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 120 }).notNull(),
  content: text("content").notNull(),
  category: varchar("category", { length: 32 }).notNull().default("note"),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_glow_agent_memories_user_enabled").on(t.userId, t.isEnabled),
  index("idx_glow_agent_memories_uuid").on(t.uuid),
]);
export type GlowAgentMemory = typeof glowAgentMemories.$inferSelect;
export type InsertGlowAgentMemory = typeof glowAgentMemories.$inferInsert;

/**
 * Private reusable briefs, guardrails, and reference material that a customer
 * explicitly attaches to a particular Agent run.
 */
export const glowAgentContextPacks = mysqlTable("glow_agent_context_packs", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  description: varchar("description", { length: 600 }),
  content: text("content").notNull(),
  isEnabled: boolean("isEnabled").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_glow_agent_context_packs_user_enabled").on(t.userId, t.isEnabled),
  index("idx_glow_agent_context_packs_uuid").on(t.uuid),
]);
export type GlowAgentContextPack = typeof glowAgentContextPacks.$inferSelect;
export type InsertGlowAgentContextPack = typeof glowAgentContextPacks.$inferInsert;

/** Per-user nudge reason state. A dismissal is permanent for that reason. */
export const userNudgeReasons = mysqlTable("user_nudge_reasons", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  reasonKey: varchar("reasonKey", { length: 40 }).notNull(),
  shownAt: timestamp("shownAt"),
  dismissedAt: timestamp("dismissedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_user_nudge_reasons_user_reason").on(t.userId, t.reasonKey),
  uniqueIndex("uq_user_nudge_reasons_user_reason").on(t.userId, t.reasonKey),
]);
export type UserNudgeReason = typeof userNudgeReasons.$inferSelect;
export type InsertUserNudgeReason = typeof userNudgeReasons.$inferInsert;

/** Immutable nudge audit rows; shown rows are the calendar-month counter source. */
export const userNudgeEvents = mysqlTable("user_nudge_events", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  reasonKey: varchar("reasonKey", { length: 40 }).notNull(),
  eventType: mysqlEnum("eventType", ["shown", "clicked", "dismissed"]).notNull(),
  actionType: varchar("actionType", { length: 40 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_user_nudge_events_user_created").on(t.userId, t.createdAt),
  index("idx_user_nudge_events_user_reason").on(t.userId, t.reasonKey),
]);
export type UserNudgeEvent = typeof userNudgeEvents.$inferSelect;
export type InsertUserNudgeEvent = typeof userNudgeEvents.$inferInsert;
