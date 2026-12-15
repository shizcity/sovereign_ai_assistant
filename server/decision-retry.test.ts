import { beforeEach, describe, expect, it, vi } from "vitest";
import { decisions, decisionActions, decisionOptions, decisionReviews, roundTableReasoning, roundTableSessions } from "../drizzle/schema";
import { getDb } from "./db";
import { getRoundTableSession } from "./roundtable";
import { buildDecisionBrief } from "./decision-brief";
import { rebuildDecisionBriefFromStoredSession } from "./decisions";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./roundtable", () => ({ getRoundTableSession: vi.fn() }));
vi.mock("./decision-brief", async () => {
  const actual = await vi.importActual<typeof import("./decision-brief")>("./decision-brief");
  return { ...actual, buildDecisionBrief: vi.fn() };
});

type DecisionRow = {
  id: number;
  uuid: string;
  userId: number;
  status: "deliberating";
  question: string;
  context: string | null;
};

const decision: DecisionRow = {
  id: 41,
  uuid: "11111111-1111-4111-8111-111111111111",
  userId: 7,
  status: "deliberating",
  question: "Which path should we choose?",
  context: null,
};

const brief = {
  schemaVersion: 1 as const,
  decisionStatement: "Choose the next path.",
  options: [
    { optionId: 10, label: "Build", strongestCase: "Fast learning.", risks: [], conditionsForSuccess: [] },
    { optionId: 11, label: "Wait", strongestCase: "More evidence.", risks: [], conditionsForSuccess: [] },
  ],
  keyDisagreements: [],
  recommendation: { optionId: 10, optionLabel: "Build", rationale: "It is testable.", confidence: 0.7 },
  minorityOpinion: undefined,
  nextAction: undefined,
  suggestedReviewAt: undefined,
};

function makeDbMock() {
  let optionsQueryCount = 0;
  let sessionsQueryCount = 0;
  const updateWhere = vi.fn().mockResolvedValue({ affectedRows: 1 });

  const db = {
    select: vi.fn((fields?: unknown) => ({
      from: vi.fn((table: unknown) => {
        if (table === decisions) {
          return { where: vi.fn(() => ({ limit: vi.fn().mockResolvedValue([decision]) })) };
        }
        if (table === decisionOptions) {
          optionsQueryCount += 1;
          return {
            where: vi.fn(() => optionsQueryCount === 1
              ? { orderBy: vi.fn().mockResolvedValue([{ id: 10 }, { id: 11 }]) }
              : Promise.resolve([{ id: 10 }, { id: 11 }])),
          };
        }
        if (table === decisionActions || table === decisionReviews) {
          return { where: vi.fn(() => ({ orderBy: vi.fn().mockResolvedValue([]) })) };
        }
        if (table === roundTableSessions) {
          sessionsQueryCount += 1;
          return {
            where: vi.fn(() => ({
              orderBy: vi.fn(() => sessionsQueryCount === 1
                ? Promise.resolve([{ id: 900, status: "completed", createdAt: new Date(), completedAt: new Date() }])
                : { limit: vi.fn().mockResolvedValue([{ id: 900 }]) }),
            })),
          };
        }
        if (table === roundTableReasoning) {
          return { where: vi.fn().mockResolvedValue([{ sentinelId: 4 }]) };
        }
        throw new Error(`Unexpected select table ${String(fields)}`);
      }),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({ where: updateWhere })),
    })),
  };
  return { db, updateWhere };
}

describe("stored Decision Brief retry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("builds from the completed linked session without rerunning Sentinels or reserving a credit", async () => {
    const { db, updateWhere } = makeDbMock();
    vi.mocked(getDb).mockResolvedValue(db as never);
    vi.mocked(getRoundTableSession).mockResolvedValue({
      sessionId: 900,
      question: decision.question,
      sentinels: [{ id: 4, name: "Sentinel", slug: "sentinel", emoji: "✦", systemPrompt: "" }],
      reasoningChains: [],
      consensusScore: 0.7,
      hasContradiction: false,
      contradictionSummary: null,
      contradictions: [],
      finalAnswer: "The stored answer.",
      finalSentinelName: "Sentinel",
      finalSentinelEmoji: "✦",
      routingReason: "stored",
      deliberationMode: "parallel",
      interruptionLog: [],
      streamId: null,
      sessionTags: [],
      sessionType: "standard",
    });
    vi.mocked(buildDecisionBrief).mockResolvedValue(brief);

    const result = await rebuildDecisionBriefFromStoredSession(7, decision.uuid);

    expect(getRoundTableSession).toHaveBeenCalledWith(900, 7);
    expect(getRoundTableSession).toHaveBeenCalledTimes(1);
    expect(buildDecisionBrief).toHaveBeenCalledOnce();
    expect(updateWhere).toHaveBeenCalledOnce();
    expect(result.status).toBe("deliberating");
  });
});
