import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invokeLLM: vi.fn(),
  getGlowAgentRunForWorker: vi.fn(),
  updateGlowAgentRun: vi.fn(),
  createGlowAgentRunStep: vi.fn(),
  updateGlowAgentRunStep: vi.fn(),
  createGlowAgentArtifact: vi.fn(),
  createGlowAgentSources: vi.fn(),
  getSentinelsForGlowAgentRun: vi.fn(),
  getGlowAgentTemplate: vi.fn(),
}));

vi.mock("./_core/llm", () => ({ invokeLLM: mocks.invokeLLM }));
vi.mock("./glow-agents/db", () => ({
  getGlowAgentRunForWorker: mocks.getGlowAgentRunForWorker,
  updateGlowAgentRun: mocks.updateGlowAgentRun,
  createGlowAgentRunStep: mocks.createGlowAgentRunStep,
  updateGlowAgentRunStep: mocks.updateGlowAgentRunStep,
  createGlowAgentArtifact: mocks.createGlowAgentArtifact,
  createGlowAgentSources: mocks.createGlowAgentSources,
  getSentinelsForGlowAgentRun: mocks.getSentinelsForGlowAgentRun,
  parseJson: (value: string, fallback: unknown) => {
    try { return JSON.parse(value); } catch { return fallback; }
  },
}));
vi.mock("./glow-agents/templates", () => ({ getGlowAgentTemplate: mocks.getGlowAgentTemplate }));

import { executeGlowAgentRun } from "./glow-agents/runner";

const response = (content: string) => ({
  choices: [{ message: { content } }],
  usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 },
});

describe("Glow Agent V1 runner", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getGlowAgentRunForWorker.mockResolvedValue({
      id: 44,
      userId: 7,
      templateId: "research-strategy",
      title: "Launch positioning decision",
      goal: "Decide how to position a privacy-first AI product for consultants.",
      context: "Early-stage product with a small launch team.",
      status: "queued",
      inputSnapshot: JSON.stringify({ sentinelIds: [1], enabledTools: ["task_planning"], boundary: "no_external_actions" }),
    });
    mocks.getGlowAgentTemplate.mockReturnValue({
      id: "research-strategy",
      systemPrompt: "Never perform external actions.",
    });
    mocks.getSentinelsForGlowAgentRun.mockResolvedValue([{ id: 1, name: "Lunaris.Vault", symbolEmoji: "◒", systemPrompt: "Be analytical." }]);
    mocks.createGlowAgentRunStep.mockImplementation(async () => ({ id: mocks.createGlowAgentRunStep.mock.calls.length, uuid: crypto.randomUUID() }));
    mocks.invokeLLM
      .mockResolvedValueOnce(response(JSON.stringify({ objective: "Choose positioning", assumptions: ["Small team"], questions: ["Who benefits?"], approach: ["Compare options"] })))
      .mockResolvedValueOnce(response("Key insight: lead with trust.\n\nRisks: evidence is still needed."))
      .mockResolvedValueOnce(response("# Recommendation\n\nLead with privacy-first positioning and validate it with customer interviews."));
  });

  it("persists a transparent planning, Sentinel, synthesis, and report lifecycle", async () => {
    await executeGlowAgentRun(44);

    expect(mocks.invokeLLM).toHaveBeenCalledTimes(3);
    expect(mocks.updateGlowAgentRun).toHaveBeenCalledWith(44, expect.objectContaining({ status: "planning" }));
    expect(mocks.updateGlowAgentRun).toHaveBeenCalledWith(44, expect.objectContaining({ status: "running" }));
    expect(mocks.createGlowAgentRunStep).toHaveBeenCalledTimes(3);
    expect(mocks.updateGlowAgentRunStep).toHaveBeenCalledTimes(3);
    expect(mocks.createGlowAgentArtifact).toHaveBeenCalledWith(expect.objectContaining({
      runId: 44,
      type: "report",
      content: expect.stringContaining("Recommendation"),
    }));
    expect(mocks.updateGlowAgentRun).toHaveBeenLastCalledWith(44, expect.objectContaining({
      status: "awaiting_review",
      currentStep: "Your report is ready to review",
      result: expect.stringContaining("No external actions"),
    }));
  });

  it("uses the native read-only web-search tool only after explicit run approval and persists provider citations", async () => {
    mocks.getGlowAgentRunForWorker.mockResolvedValue({
      id: 44,
      userId: 7,
      templateId: "research-strategy",
      title: "Current market landscape",
      goal: "Assess current public evidence for a privacy-first AI launch strategy.",
      context: null,
      status: "queued",
      inputSnapshot: JSON.stringify({ sentinelIds: [1], enabledTools: ["task_planning", "web_research"], boundary: "no_external_actions", webResearch: true }),
    });
    mocks.invokeLLM.mockReset();
    mocks.invokeLLM
      .mockResolvedValueOnce(response(JSON.stringify({ objective: "Assess evidence", assumptions: [], questions: ["What evidence exists?"], approach: ["Research"] })))
      .mockResolvedValueOnce({
        ...response("A public evidence digest. ([example.com](https://example.com/source?utm_source=search))"),
        choices: [{ message: {
          content: "A public evidence digest.",
          metadata: { annotations: [{ type: "url_citation", url_citation: { title: "Primary source", url: "https://example.com/source?utm_source=search" } }] },
        } }],
      })
      .mockResolvedValueOnce(response("Key perspective."))
      .mockResolvedValueOnce(response("# Recommendation\nUse the evidence carefully. [[S1]]\nNever cite [[S99]]."));

    await executeGlowAgentRun(44);

    expect(mocks.invokeLLM).toHaveBeenCalledTimes(4);
    expect(mocks.invokeLLM.mock.calls[1]?.[0]).toMatchObject({ tools: [{ type: "web_search" }], tool_choice: "auto" });
    expect(mocks.createGlowAgentSources).toHaveBeenCalledWith([expect.objectContaining({
      runId: 44,
      citationKey: "S1",
      title: "Primary source",
      url: "https://example.com/source",
    })]);
    expect(mocks.createGlowAgentArtifact).toHaveBeenLastCalledWith(expect.objectContaining({
      content: expect.stringContaining("## Sources"),
    }));
    const lastArtifact = mocks.createGlowAgentArtifact.mock.calls[mocks.createGlowAgentArtifact.mock.calls.length - 1]?.[0];
    expect(lastArtifact?.content).not.toContain("[[S99]]");
  });

  it("continues without external evidence when an approved retrieval step fails", async () => {
    mocks.getGlowAgentRunForWorker.mockResolvedValue({
      id: 44,
      userId: 7,
      templateId: "research-strategy",
      title: "Fallback research run",
      goal: "Assess a strategy while handling unavailable public evidence safely.",
      context: null,
      status: "queued",
      inputSnapshot: JSON.stringify({ sentinelIds: [1], enabledTools: ["task_planning", "web_research"], boundary: "no_external_actions", webResearch: true }),
    });
    mocks.invokeLLM.mockReset();
    mocks.invokeLLM
      .mockResolvedValueOnce(response(JSON.stringify({ objective: "Assess safely", assumptions: [], questions: [], approach: ["Analyze"] })))
      .mockRejectedValueOnce(new Error("native web search unavailable"))
      .mockResolvedValueOnce(response("A careful perspective without external evidence."))
      .mockResolvedValueOnce(response("# Recommendation\nProceed with explicit uncertainty."));

    await executeGlowAgentRun(44);

    expect(mocks.createGlowAgentSources).not.toHaveBeenCalled();
    expect(mocks.updateGlowAgentRunStep).toHaveBeenCalledWith(expect.any(Number), expect.objectContaining({ status: "failed", output: expect.stringContaining("did not return usable cited evidence") }));
    expect(mocks.updateGlowAgentRun).toHaveBeenLastCalledWith(44, expect.objectContaining({
      status: "awaiting_review",
      result: expect.stringContaining("no validated source citations"),
    }));
  });
});
