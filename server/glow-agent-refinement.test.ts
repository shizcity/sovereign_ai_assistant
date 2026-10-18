import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getGlowAgentRunDetail: vi.fn(),
  countGlowAgentRunsForMonth: vi.fn(),
  createGlowAgentRun: vi.fn(),
  getAllSentinels: vi.fn(),
  executeGlowAgentRun: vi.fn(),
}));

vi.mock("./glow-agents/db", () => ({
  archiveGlowAgent: vi.fn(),
  cancelGlowAgentRun: vi.fn(),
  countGlowAgentRunsForMonth: mocks.countGlowAgentRunsForMonth,
  createGlowAgent: vi.fn(),
  createGlowAgentContextPack: vi.fn(),
  createGlowAgentMemory: vi.fn(),
  createGlowAgentRun: mocks.createGlowAgentRun,
  deleteGlowAgentContextPack: vi.fn(),
  deleteGlowAgentMemory: vi.fn(),
  deleteGlowAgentRun: vi.fn(),
  formatGlowAgentPrivateContext: vi.fn(),
  getGlowAgentByUuid: vi.fn(),
  getGlowAgentRunDetail: mocks.getGlowAgentRunDetail,
  listGlowAgentContextPacks: vi.fn(),
  listGlowAgentRuns: vi.fn(),
  listGlowAgents: vi.fn(),
  listGlowAgentMemories: vi.fn(),
  MAX_AGENT_CONTEXT_PACKS_PER_RUN: 3,
  MAX_AGENT_MEMORIES_PER_RUN: 6,
  normalizeGlowAgentPrivateContextSelection: (value: unknown) => value,
  parseJson: (value: string, fallback: unknown) => {
    try { return JSON.parse(value); } catch { return fallback; }
  },
  resolveGlowAgentPrivateContext: vi.fn(),
  updateGlowAgentContextPack: vi.fn(),
  updateGlowAgentMemory: vi.fn(),
}));
vi.mock("./sentinels-db", () => ({ getAllSentinels: mocks.getAllSentinels }));
vi.mock("./glow-agents/runner", () => ({ executeGlowAgentRun: mocks.executeGlowAgentRun }));

import { glowAgentsRouter, privateContextSelectionSchema } from "./routers/glowAgents";

const runUuid = "11111111-1111-4111-8111-111111111111";
const refinedUuid = "22222222-2222-4222-8222-222222222222";
const caller = glowAgentsRouter.createCaller({
  user: { id: 7, subscriptionTier: "pro", role: "user", name: "Test User", email: "test@example.com", openId: "oid_test" },
  req: {} as Request,
  res: {} as Response,
} as any);

describe("Glow Agent refinement ownership and lineage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.countGlowAgentRunsForMonth.mockResolvedValue(0);
    mocks.getAllSentinels.mockResolvedValue([{ id: 4, slug: "nyx", name: "Nyx" }]);
    mocks.createGlowAgentRun.mockResolvedValue({ id: 45, uuid: refinedUuid });
    mocks.getGlowAgentRunDetail.mockResolvedValue({
      run: {
        id: 44,
        uuid: runUuid,
        userId: 7,
        agentId: null,
        templateId: "research-strategy",
        title: "Launch positioning",
        goal: "Choose a clear launch position for a privacy-first AI product.",
        context: "Use a concise, founder-led voice.",
        status: "awaiting_review",
        inputSnapshot: JSON.stringify({ sentinelIds: [4], boundary: "no_external_actions", webResearch: false }),
      },
      artifacts: [{ type: "report", content: "# Prior report\nUse customer interviews to validate positioning." }],
      steps: [],
      sources: [],
    });
  });

  it("rejects duplicate private-context UUIDs before any run is created", () => {
    const uuid = "33333333-3333-4333-8333-333333333333";
    expect(privateContextSelectionSchema.safeParse({ memoryUuids: [uuid, uuid] }).success).toBe(false);
    expect(privateContextSelectionSchema.safeParse({ contextPackUuids: [uuid, uuid] }).success).toBe(false);
  });

  it("creates a customer-owned child run with no external-action boundary", async () => {
    const result = await caller.runs.refine({
      uuid: runUuid,
      instruction: "Make the risks concrete for a smaller launch budget.",
      webResearch: false,
    });

    expect(result).toEqual({ id: 45, uuid: refinedUuid, status: "queued" });
    expect(mocks.getGlowAgentRunDetail).toHaveBeenCalledWith(7, runUuid);
    expect(mocks.createGlowAgentRun).toHaveBeenCalledWith(expect.objectContaining({
      userId: 7,
      parentRunId: 44,
      templateId: "research-strategy",
      inputSnapshot: expect.stringContaining('"parentRunUuid":"11111111-1111-4111-8111-111111111111"'),
      context: expect.stringContaining("Prior Glow report"),
    }));
    expect(mocks.executeGlowAgentRun).toHaveBeenCalledWith(45);
  });

  it("does not create a refinement when the original run is not owned by the caller", async () => {
    mocks.getGlowAgentRunDetail.mockResolvedValue(null);

    await expect(caller.runs.refine({
      uuid: runUuid,
      instruction: "Make the risks concrete for a smaller launch budget.",
    })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.createGlowAgentRun).not.toHaveBeenCalled();
    expect(mocks.executeGlowAgentRun).not.toHaveBeenCalled();
  });

  it("requires a completed report before creating a refinement", async () => {
    mocks.getGlowAgentRunDetail.mockResolvedValue({
      run: { id: 44, uuid: runUuid, status: "running", userId: 7 },
      artifacts: [],
      steps: [],
      sources: [],
    });

    await expect(caller.runs.refine({
      uuid: runUuid,
      instruction: "Make the risks concrete for a smaller launch budget.",
    })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(mocks.createGlowAgentRun).not.toHaveBeenCalled();
  });
});
