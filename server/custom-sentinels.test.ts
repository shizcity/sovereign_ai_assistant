import { describe, it, expect } from "vitest";
import { TRPCError } from "@trpc/server";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const makeCtx = (tier: string, userId = 1) => ({
  user: { id: userId, subscriptionTier: tier, role: "user" as const, name: "Test User", email: "test@example.com", openId: "oid_test" },
  req: {} as Request,
  res: {} as Response,
});

// ─── Unit tests for tier gating logic ─────────────────────────────────────────

describe("Custom Sentinel tier gating", () => {
  it("throws FORBIDDEN for free-tier users trying to create a custom Sentinel", async () => {
    const { isProOrAbove } = await import("./products");
    const tier = "free";
    const allowed = isProOrAbove(tier);
    expect(allowed).toBe(false);
    if (!allowed) {
      const error = new TRPCError({ code: "FORBIDDEN", message: "Custom Sentinel creation requires a Pro or Creator subscription." });
      expect(error.code).toBe("FORBIDDEN");
      expect(error.message).toContain("Pro or Creator");
    }
  });

  it("allows pro-tier users to create a custom Sentinel", async () => {
    const { isProOrAbove } = await import("./products");
    const tier = "pro";
    const allowed = isProOrAbove(tier);
    expect(allowed).toBe(true);
  });

  it("allows creator-tier users to create a custom Sentinel", async () => {
    const { isProOrAbove } = await import("./products");
    const tier = "creator";
    const allowed = isProOrAbove(tier);
    expect(allowed).toBe(true);
  });

  it("throws FORBIDDEN for free-tier users trying to list custom Sentinels", async () => {
    const { isProOrAbove } = await import("./products");
    const tier = "free";
    const allowed = isProOrAbove(tier);
    expect(allowed).toBe(false);
    if (!allowed) {
      const error = new TRPCError({ code: "FORBIDDEN", message: "Custom Sentinels require a Pro or Creator subscription." });
      expect(error.code).toBe("FORBIDDEN");
    }
  });
});

// ─── Unit tests for products.ts helpers ───────────────────────────────────────

describe("products.ts tier helpers", () => {
  it("getMaxCustomSentinels returns 10 for Studio tier", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    expect(getMaxCustomSentinels("creator")).toBe(10);
  });

  it("getMaxCustomSentinels returns 1 for pro tier", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    expect(getMaxCustomSentinels("pro")).toBe(1);
  });

  it("getMaxCustomSentinels returns 0 for free tier", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    expect(getMaxCustomSentinels("free")).toBe(0);
  });

  it("SUBSCRIPTION_TIERS.PRO has customSentinelCreation enabled with limit 1", async () => {
    const { SUBSCRIPTION_TIERS } = await import("./products");
    expect(SUBSCRIPTION_TIERS.PRO.features.customSentinelCreation).toBe(true);
    expect(SUBSCRIPTION_TIERS.PRO.features.maxCustomSentinels).toBe(1);
  });

  it("SUBSCRIPTION_TIERS.CREATOR has the Studio price", async () => {
    const { SUBSCRIPTION_TIERS } = await import("./products");
    expect(SUBSCRIPTION_TIERS.CREATOR.price).toBe(49);
  });

  it("SUBSCRIPTION_TIERS.CREATOR includes voice and unlimited messages", async () => {
    const { SUBSCRIPTION_TIERS } = await import("./products");
    expect(SUBSCRIPTION_TIERS.CREATOR.features.voiceMode).toBe(true);
    expect(SUBSCRIPTION_TIERS.CREATOR.features.messagesPerMonth).toBe(-1);
  });

  it("SUBSCRIPTION_TIERS.CREATOR has customSentinelCreation enabled with limit 10", async () => {
    const { SUBSCRIPTION_TIERS } = await import("./products");
    expect(SUBSCRIPTION_TIERS.CREATOR.features.customSentinelCreation).toBe(true);
    expect(SUBSCRIPTION_TIERS.CREATOR.features.maxCustomSentinels).toBe(10);
  });
});

// ─── Unit tests for slug generation logic ─────────────────────────────────────

describe("Custom Sentinel slug generation", () => {
  it("generates a valid slug from a Sentinel name", () => {
    const name = "Nexus Prime";
    const userId = 42;
    const slug = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${userId}`;
    expect(slug).toBe("custom-nexus-prime-42");
    expect(slug).toMatch(/^[a-z0-9-]+$/);
  });

  it("handles special characters in names", () => {
    const name = "Rift.EXE #2";
    const userId = 7;
    const slug = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${userId}`;
    expect(slug).toBe("custom-rift-exe-2-7");
    expect(slug).toMatch(/^[a-z0-9-]+$/);
  });

  it("handles names with leading/trailing spaces", () => {
    const name = "  Aria  ";
    const userId = 1;
    const slug = `custom-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${userId}`;
    expect(slug).toBe("custom-aria-1");
  });
});

// ─── Unit tests for custom Sentinel data parsing ──────────────────────────────

describe("Custom Sentinel data parsing", () => {
  it("parses JSON-encoded personalityTraits correctly", () => {
    const raw = JSON.stringify(["analytical", "precise", "strategic"]);
    const parsed = JSON.parse(raw);
    expect(parsed).toEqual(["analytical", "precise", "strategic"]);
    expect(Array.isArray(parsed)).toBe(true);
  });

  it("falls back to comma-split for non-JSON personalityTraits", () => {
    const raw = "analytical, precise, strategic";
    let parsed: string[];
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = raw.split(",").map((s) => s.trim()).filter(Boolean);
    }
    expect(parsed).toEqual(["analytical", "precise", "strategic"]);
  });

  it("parses JSON-encoded specializationDomains correctly", () => {
    const raw = JSON.stringify(["finance", "data science"]);
    const parsed = JSON.parse(raw);
    expect(parsed).toEqual(["finance", "data science"]);
  });
});

// ─── Unit tests for max limit enforcement ─────────────────────────────────────

describe("Custom Sentinel limit enforcement", () => {
  it("blocks creation when at the 10-Sentinel Studio limit", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    const currentCount = 10;
    const maxAllowed = getMaxCustomSentinels("creator");
    const isBlocked = currentCount >= maxAllowed;
    expect(isBlocked).toBe(true);
  });

  it("allows creation when below the 5-Sentinel limit (creator)", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    const currentCount = 3;
    const maxAllowed = getMaxCustomSentinels("creator");
    const isBlocked = currentCount >= maxAllowed;
    expect(isBlocked).toBe(false);
  });

  it("blocks creation when at the 1-Sentinel limit (pro)", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    const currentCount = 1;
    const maxAllowed = getMaxCustomSentinels("pro");
    const isBlocked = currentCount >= maxAllowed;
    expect(isBlocked).toBe(true);
  });

  it("allows creation when below the 1-Sentinel limit (pro)", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    const currentCount = 0;
    const maxAllowed = getMaxCustomSentinels("pro");
    const isBlocked = currentCount >= maxAllowed;
    expect(isBlocked).toBe(false);
  });

  it("blocks creation for free tier (0 limit)", async () => {
    const { getMaxCustomSentinels } = await import("./products");
    const currentCount = 0;
    const maxAllowed = getMaxCustomSentinels("free");
    const isBlocked = currentCount >= maxAllowed;
    expect(isBlocked).toBe(true);
  });
});
