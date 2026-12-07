/**
 * Stripe product and pricing configuration
 * Defines subscription tiers and their features
 */

export const SUBSCRIPTION_TIERS = {
  FREE: {
    name: "Free",
    price: 0,
    stripePriceId: "", // No Stripe price for free tier
    features: {
      messagesPerMonth: 50,
      sentinelsAccess: 3, // Vixen, Mischief, Lunaris
      multiSentinelConversations: false,
      voiceMode: false,
      memoryRetentionDays: 30,
      templateCreation: false,
      customSentinelCreation: false,
      maxCustomSentinels: 0,
      agentRunsPerMonth: 1,
      personalAgents: false,
      multiSentinelAgents: true,
      prioritySupport: false,
    },
  },
  PRO: {
    name: "Pro",
    price: 19, // $19/month
    stripePriceId: process.env.STRIPE_PRO_PRICE_ID || "price_1SwdRy5jgxhMpQ2alln6kVuo",
    stripeAnnualPriceId: process.env.STRIPE_PRO_ANNUAL_PRICE_ID || "price_1UjxaS5jgxhMpQ2a7PDINOh4",
    features: {
      messagesPerMonth: -1, // Unlimited
      sentinelsAccess: 6, // All Sentinels
      multiSentinelConversations: true,
      voiceMode: true,
      memoryRetentionDays: -1, // Unlimited
      templateCreation: true,
      customSentinelCreation: true,
      maxCustomSentinels: 1,
      agentRunsPerMonth: 20,
      personalAgents: true,
      multiSentinelAgents: true,
      prioritySupport: true,
    },
  },
  CREATOR: {
    // Internal key remains `creator`; the public display name is Studio.
    name: "Studio",
    price: 49, // $49/month for new Studio subscribers
    stripePriceId: process.env.STRIPE_STUDIO_PRICE_ID || "price_1Ujxfy5jgxhMpQ2aEYw48Jrz",
    stripeAnnualPriceId: process.env.STRIPE_STUDIO_ANNUAL_PRICE_ID || "price_1UjxaS5jgxhMpQ2aJulaRbX2",
    features: {
      messagesPerMonth: -1, // Unlimited
      sentinelsAccess: 6, // All Sentinels
      multiSentinelConversations: true,
      voiceMode: true,
      memoryRetentionDays: -1, // Unlimited
      templateCreation: true,
      customSentinelCreation: true,
      maxCustomSentinels: 10,
      agentRunsPerMonth: 60,
      personalAgents: true,
      multiSentinelAgents: true,
      prioritySupport: true,
    },
  },
} as const;

/** A legacy Creator subscriber is identified by the old $29/month recurring price. */
export const GRANDFATHERED_CREATOR_PRICE_CENTS = 2900;
export const CUSTOM_SENTINEL_ADDON_PRICE_ID = process.env.STRIPE_CUSTOM_SENTINEL_ADDON_PRICE_ID || "price_1Ujxfd5jgxhMpQ2afwUABahH";
export const CUSTOM_SENTINEL_ADDON_PRICE_CENTS = 500;

export type SubscriptionTier = keyof typeof SUBSCRIPTION_TIERS;

/**
 * The 3 Sentinels available on the Free tier, in order of insertion.
 * Vixen's Den, Mischief.EXE, Lunaris.Vault
 */
export const FREE_TIER_SENTINEL_SLUGS = ["vixens-den", "mischief-exe", "lunaris-vault"] as const;

/**
 * Get the number of Sentinels a tier can access (-1 = all)
 */
export function getSentinelLimit(tier: string): number {
  const tierData = SUBSCRIPTION_TIERS[tier.toUpperCase() as SubscriptionTier];
  return tierData?.features.sentinelsAccess ?? SUBSCRIPTION_TIERS.FREE.features.sentinelsAccess;
}

/**
 * Check if a user has access to a specific feature based on their tier
 */
export function hasFeatureAccess(
  tier: string,
  feature: keyof typeof SUBSCRIPTION_TIERS.FREE.features
): boolean {
  const tierData = SUBSCRIPTION_TIERS[tier.toUpperCase() as SubscriptionTier];
  if (!tierData) return false;

  const featureValue = tierData.features[feature];
  if (typeof featureValue === "boolean") return featureValue;
  if (typeof featureValue === "number") return featureValue > 0 || featureValue === -1;

  return false;
}

/**
 * Get the message limit for a tier (-1 means unlimited)
 */
export function getMessageLimit(tier: string): number {
  const tierData = SUBSCRIPTION_TIERS[tier.toUpperCase() as SubscriptionTier];
  return tierData?.features.messagesPerMonth ?? SUBSCRIPTION_TIERS.FREE.features.messagesPerMonth;
}

/**
 * Get the max number of custom Sentinels allowed for a tier
 */
export function getMaxCustomSentinels(tier: string): number {
  const tierData = SUBSCRIPTION_TIERS[tier.toUpperCase() as SubscriptionTier];
  return tierData?.features.maxCustomSentinels ?? 0;
}

/** Get the number of customer-initiated Glow Agent runs allowed each month. */
export function getAgentRunLimit(tier: string): number {
  const tierData = SUBSCRIPTION_TIERS[tier.toUpperCase() as SubscriptionTier];
  return tierData?.features.agentRunsPerMonth ?? SUBSCRIPTION_TIERS.FREE.features.agentRunsPerMonth;
}

/**
 * Check if a tier includes Pro-level features (Pro or Creator)
 * Re-exported from shared/tier.ts — single source of truth.
 */
export { isProOrAbove, isCreatorOrAbove, getTierLabel, getNextTier } from "../shared/tier";
