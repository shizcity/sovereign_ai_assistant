import { describe, expect, it } from "vitest";
import {
  GLOW_AGENT_ALLOWED_TOOLS,
  assertAgentSentinelAccess,
  assertAgentWebResearchAccess,
  assertSafeAgentTools,
  GLOW_AGENT_FAST_REVIEW_MODEL,
  GLOW_AGENT_MODEL,
  GLOW_AGENT_WEB_RESEARCH_MODEL,
  getGlowAgentModel,
  getAgentRunAllowance,
  monthWindow,
} from "./glow-agents/policy";
import { GLOW_AGENT_TEMPLATES, getGlowAgentTemplate, publicAgentTemplate } from "./glow-agents/templates";

describe("Glow Agents V1 entitlement policy", () => {
  it("gives Free users one controlled run per month", () => {
    expect(getAgentRunAllowance("free", 0)).toEqual({ tier: "free", limit: 1, used: 0, remaining: 1, canRun: true });
    expect(getAgentRunAllowance("free", 1)).toEqual({ tier: "free", limit: 1, used: 1, remaining: 0, canRun: false });
  });

  it("gives Pro and Creator meaningful bounded monthly allowances", () => {
    expect(getAgentRunAllowance("pro", 7)).toMatchObject({ limit: 20, remaining: 13, canRun: true });
    expect(getAgentRunAllowance("creator", 60)).toMatchObject({ limit: 60, remaining: 0, canRun: false });
  });

  it("uses a UTC calendar-month accounting window", () => {
    const { start, end } = monthWindow(new Date("2026-10-17T22:00:00.000Z"));
    expect(start.toISOString()).toBe("2026-10-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2026-11-01T00:00:00.000Z");
  });
});

describe("Glow Agents V1 safety policy", () => {
  it("keeps customer-facing Agent reasoning Gemini-first without a model picker", () => {
    expect(getGlowAgentModel("planning")).toBe(GLOW_AGENT_MODEL);
    expect(getGlowAgentModel("synthesis")).toBe(GLOW_AGENT_MODEL);
    expect(getGlowAgentModel("quality_review")).toBe(GLOW_AGENT_MODEL);
    expect(getGlowAgentModel("sentinel_critique")).toBe(GLOW_AGENT_FAST_REVIEW_MODEL);
    expect(GLOW_AGENT_MODEL).toMatch(/^gemini-/);
    expect(GLOW_AGENT_FAST_REVIEW_MODEL).toMatch(/^gemini-/);
    expect(GLOW_AGENT_WEB_RESEARCH_MODEL).not.toBe(GLOW_AGENT_MODEL);
  });

  it("only accepts the bounded V1 tool allowlist", () => {
    expect(assertSafeAgentTools([...GLOW_AGENT_ALLOWED_TOOLS])).toEqual([...GLOW_AGENT_ALLOWED_TOOLS]);
    expect(() => assertSafeAgentTools(["task_planning", "send_email"])).toThrow("unsupported V1 tool");
  });

  it("prevents Free users from invoking Pro-only Sentinels", () => {
    expect(() => assertAgentSentinelAccess("free", ["nyx"])).toThrow("Pro or Creator");
    expect(() => assertAgentSentinelAccess("free", ["vixens-den", "mischief-exe"])).not.toThrow();
  });

  it("enforces a one-to-three Sentinel collaboration boundary", () => {
    expect(() => assertAgentSentinelAccess("pro", [])).toThrow("between one and three");
    expect(() => assertAgentSentinelAccess("pro", ["nyx", "rift-exe", "lunaris-vault", "vixens-den"])).toThrow("between one and three");
  });

  it("requires Pro or Creator for an explicitly approved web-research run", () => {
    expect(() => assertAgentWebResearchAccess("free", true)).toThrow("Pro or Creator");
    expect(() => assertAgentWebResearchAccess("pro", true)).not.toThrow();
    expect(() => assertAgentWebResearchAccess("creator", true)).not.toThrow();
    expect(() => assertAgentWebResearchAccess("free", false)).not.toThrow();
  });
});

describe("Glow Agent template catalog", () => {
  it("ships a unique, retrievable V1 template catalog", () => {
    const ids = GLOW_AGENT_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("research-strategy");
    expect(getGlowAgentTemplate("decision-partner")?.name).toBe("Decision Partner");
    expect(getGlowAgentTemplate("missing-template")).toBeNull();
  });

  it("never exposes a system prompt to template discovery", () => {
    const publicTemplate = publicAgentTemplate(GLOW_AGENT_TEMPLATES[0]);
    expect(publicTemplate).not.toHaveProperty("systemPrompt");
    expect(publicTemplate.enabledTools).toEqual([...GLOW_AGENT_ALLOWED_TOOLS]);
  });

  it("explicitly states the no-external-action safety boundary in every template", () => {
    for (const template of GLOW_AGENT_TEMPLATES) {
      expect(template.systemPrompt).toContain("customer explicitly enabled cited web retrieval");
      expect(template.systemPrompt).toContain("take actions outside Glow");
    }
  });
});
