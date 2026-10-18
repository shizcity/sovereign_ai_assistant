import { FREE_TIER_SENTINEL_SLUGS, getAgentRunLimit } from "../products";

/**
 * Customers choose a capability, never a model. Gemini Pro owns planning,
 * evidence interpretation, quality review, and final recommendations.
 */
export const GLOW_AGENT_MODEL = "gemini-3.1-pro-preview";
export const GLOW_AGENT_FAST_REVIEW_MODEL = "gemini-3-flash-preview";

export type GlowAgentModelRoute = "planning" | "sentinel_critique" | "quality_review" | "synthesis";

export function getGlowAgentModel(route: GlowAgentModelRoute) {
  return route === "sentinel_critique" ? GLOW_AGENT_FAST_REVIEW_MODEL : GLOW_AGENT_MODEL;
}

/**
 * Temporary server-only citation adapter. It is never customer-selectable and
 * is isolated to native source metadata until Gemini grounding annotations are
 * available through the platform proxy. Gemini remains the decision model.
 */
export const GLOW_AGENT_WEB_RESEARCH_MODEL = "gpt-5-mini";

/** V1 Agents are deliberately bounded: no logins, writes, purchases, or unattended work. */
export const GLOW_AGENT_ALLOWED_TOOLS = [
  "task_planning",
  "multi_sentinel_analysis",
  "report_generation",
  "web_research",
] as const;

export type GlowAgentTool = (typeof GLOW_AGENT_ALLOWED_TOOLS)[number];

export function monthWindow(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { start, end };
}

export function getAgentRunAllowance(tier: string | null | undefined, runsThisMonth: number) {
  const normalizedTier = (tier ?? "free").toLowerCase();
  const limit = getAgentRunLimit(normalizedTier);
  return {
    tier: normalizedTier,
    limit,
    used: runsThisMonth,
    remaining: Math.max(0, limit - runsThisMonth),
    canRun: runsThisMonth < limit,
  };
}

export function assertSafeAgentTools(tools: readonly string[]): GlowAgentTool[] {
  const unique = Array.from(new Set(tools));
  if (unique.length === 0 || unique.some((tool) => !GLOW_AGENT_ALLOWED_TOOLS.includes(tool as GlowAgentTool))) {
    throw new Error("Agent configuration includes an unsupported V1 tool.");
  }
  return unique as GlowAgentTool[];
}

export function canUseSentinelSlug(tier: string | null | undefined, slug: string) {
  const normalizedTier = (tier ?? "free").toLowerCase();
  return normalizedTier !== "free" || FREE_TIER_SENTINEL_SLUGS.includes(slug as typeof FREE_TIER_SENTINEL_SLUGS[number]);
}

export function assertAgentSentinelAccess(tier: string | null | undefined, slugs: string[]) {
  if (slugs.length === 0 || slugs.length > 3) {
    throw new Error("Choose between one and three Sentinels for an Agent run.");
  }
  const disallowed = slugs.filter((slug) => !canUseSentinelSlug(tier, slug));
  if (disallowed.length > 0) {
    throw new Error("Your selected Sentinels require a Pro or Creator subscription.");
  }
}

/** Public-web retrieval is an explicit, per-run Pro/Creator option. */
export function canUseAgentWebResearch(tier: string | null | undefined) {
  const normalizedTier = (tier ?? "free").toLowerCase();
  return normalizedTier === "pro" || normalizedTier === "creator";
}

export function assertAgentWebResearchAccess(tier: string | null | undefined, requested: boolean) {
  if (requested && !canUseAgentWebResearch(tier)) {
    throw new Error("Cited web research is available with a Pro or Creator subscription.");
  }
}
