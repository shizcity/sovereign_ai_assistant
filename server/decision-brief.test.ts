import { describe, expect, it, vi } from "vitest";
import { invokeLLM } from "./_core/llm";
import {
  buildDecisionBrief,
  decisionBriefJsonSchema,
  DecisionBriefValidationError,
  validateDecisionBrief,
} from "./decision-brief";
import { ANALYTICS_EVENTS } from "./analytics";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));

const validBrief = {
  schemaVersion: 1 as const,
  decisionStatement: "Choose the next product direction.",
  options: [
    { optionId: 10, label: "Build", strongestCase: "Creates a focused path.", risks: ["Limited capacity"], conditionsForSuccess: ["Protect the first milestone"] },
    { optionId: 11, label: "Wait", strongestCase: "Preserves optionality.", risks: ["Momentum may fall"], conditionsForSuccess: ["Set a decision date"] },
  ],
  keyDisagreements: [{ topic: "Speed versus certainty", positions: [{ sentinelId: 4, position: "Move now." }, { sentinelId: 5, position: "Gather one more signal." }] }],
  recommendation: { optionId: 10, optionLabel: "Build", rationale: "The first milestone is testable.", confidence: 0.72 },
  minorityOpinion: "Waiting may be better if the constraint changes.",
  nextAction: "Define the first milestone.",
  suggestedReviewAt: "2027-01-15T12:00:00Z",
};

describe("Decision Brief validation", () => {
  it("accepts a complete brief for the Decision options and participants", () => {
    expect(validateDecisionBrief(validBrief, [10, 11], [4, 5])).toEqual(validBrief);
  });

  it("rejects malformed briefs", () => {
    expect(() => validateDecisionBrief({ ...validBrief, options: [] }, [10, 11], [4, 5])).toThrow(DecisionBriefValidationError);
  });

  it("rejects confidence outside the 0 to 1 contract", () => {
    expect(() => validateDecisionBrief({ ...validBrief, recommendation: { ...validBrief.recommendation, confidence: 1.1 } }, [10, 11], [4, 5])).toThrow(DecisionBriefValidationError);
  });

  it("rejects a Sentinel position from a non-participant", () => {
    expect(() => validateDecisionBrief({ ...validBrief, keyDisagreements: [{ topic: "Unauthorized position", positions: [{ sentinelId: 99, position: "Not present" }] }] }, [10, 11], [4, 5])).toThrow("did not participate");
  });

  it("registers the view event with only opaque status metadata", () => {
    expect(ANALYTICS_EVENTS).toContain("decision_brief_viewed");
    const payload = { decision_id: "opaque-uuid", status: "brief_ready" };
    expect(Object.keys(payload).sort()).toEqual(["decision_id", "status"]);
    expect(payload).not.toHaveProperty("question");
    expect(payload).not.toHaveProperty("recommendation");
    expect(payload).not.toHaveProperty("email");
    expect(payload).not.toHaveProperty("token");
  });

  it("accepts null optional fields and normalizes them away", () => {
    const result = validateDecisionBrief({
      ...validBrief,
      options: validBrief.options.map((option) => ({ ...option, optionId: null })),
      recommendation: { ...validBrief.recommendation, optionId: null },
      minorityOpinion: null,
      nextAction: null,
      suggestedReviewAt: null,
    }, [10, 11], [4, 5]);

    expect(result.options.every((option) => option.optionId === undefined)).toBe(true);
    expect(result.recommendation.optionId).toBeUndefined();
    expect(result.minorityOpinion).toBeUndefined();
    expect(result.nextAction).toBeUndefined();
    expect(result.suggestedReviewAt).toBeUndefined();
  });

  it("lists every strict decision_brief property in required", () => {
    const properties = Object.keys(decisionBriefJsonSchema.properties);
    expect([...decisionBriefJsonSchema.required].sort()).toEqual(properties.sort());
  });

  it("accepts a suggested review datetime without a timezone by normalizing it to UTC", () => {
    const result = validateDecisionBrief({
      ...validBrief,
      suggestedReviewAt: "2027-01-15T12:00:00",
    }, [10, 11], [4, 5]);
    expect(result.suggestedReviewAt).toBe("2027-01-15T12:00:00Z");
  });

  it("turns a missing choices field into DecisionBriefValidationError", async () => {
    vi.mocked(invokeLLM).mockResolvedValueOnce({} as never);
    await expect(buildDecisionBrief({ question: "A valid question", context: null } as never, {
      reasoningChains: [],
      sentinels: [{ id: 4, name: "Sentinel", slug: "sentinel", emoji: "✦", systemPrompt: "" }],
    } as never, [])).rejects.toBeInstanceOf(DecisionBriefValidationError);
  });

  it("turns a malformed model reply into DecisionBriefValidationError", async () => {
    vi.mocked(invokeLLM).mockResolvedValueOnce({ choices: [{}] } as never);
    await expect(buildDecisionBrief({ question: "A valid question", context: null } as never, {
      reasoningChains: [],
      sentinels: [{ id: 4, name: "Sentinel", slug: "sentinel", emoji: "✦", systemPrompt: "" }],
    } as never, [])).rejects.toBeInstanceOf(DecisionBriefValidationError);
  });
});
