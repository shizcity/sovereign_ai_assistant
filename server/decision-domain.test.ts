import { describe, expect, it } from "vitest";
import {
  DECISION_STATUSES,
  InvalidDecisionTransitionError,
  allowedDecisionTransitions,
  canAccessDecisionChild,
  canTransitionDecision,
  isDecisionOwner,
  toDecisionAnalyticsMetadata,
  transitionDecisionStatus,
  type DecisionStatus,
} from "./decision-domain";

describe("Decision lifecycle state machine", () => {
  const validTransitions: Record<DecisionStatus, readonly DecisionStatus[]> = {
    draft: ["deliberating", "archived"],
    deliberating: ["brief_ready", "draft", "archived"],
    brief_ready: ["deliberating", "decided", "archived"],
    decided: ["in_progress", "review_due", "archived"],
    in_progress: ["review_due", "completed", "archived"],
    review_due: ["in_progress", "completed", "archived"],
    completed: ["in_progress", "archived"],
    archived: ["draft", "brief_ready", "decided", "in_progress", "completed"],
  };

  it.each(Object.entries(validTransitions))(
    "allows every approved transition from %s",
    (from, targets) => {
      for (const target of targets) {
        expect(canTransitionDecision(from as DecisionStatus, target)).toBe(true);
        expect(transitionDecisionStatus(from as DecisionStatus, target)).toBe(target);
      }
      expect(allowedDecisionTransitions(from as DecisionStatus)).toEqual(targets);
    },
  );

  it("covers every lifecycle status in the transition table", () => {
    expect(Object.keys(validTransitions).sort()).toEqual([...DECISION_STATUSES].sort());
  });

  it.each([
    ["draft", "brief_ready"],
    ["draft", "decided"],
    ["deliberating", "decided"],
    ["brief_ready", "in_progress"],
    ["decided", "completed"],
    ["completed", "review_due"],
    ["review_due", "brief_ready"],
    ["archived", "deliberating"],
  ] as const)("rejects invalid transition %s -> %s", (from, to) => {
    expect(canTransitionDecision(from, to)).toBe(false);
    expect(() => transitionDecisionStatus(from, to)).toThrowError(
      new InvalidDecisionTransitionError(from, to),
    );
  });

  it("does not mutate state when a transition is rejected", () => {
    let status: DecisionStatus = "brief_ready";

    expect(() => {
      transitionDecisionStatus(status, "completed");
    }).toThrow();

    expect(status).toBe("brief_ready");
  });

  it("preserves the explicit reconsideration path", () => {
    expect(transitionDecisionStatus("brief_ready", "deliberating")).toBe("deliberating");
  });

  it("allows a completed Decision to create a follow-up action without reopening the old result", () => {
    expect(transitionDecisionStatus("completed", "in_progress")).toBe("in_progress");
  });

  it("supports archiving from every active state", () => {
    for (const status of DECISION_STATUSES.filter((value) => value !== "archived")) {
      expect(canTransitionDecision(status, "archived")).toBe(true);
    }
  });

  it("does not allow an archived Decision to return to deliberating", () => {
    expect(canTransitionDecision("archived", "deliberating")).toBe(false);
  });

  it("restores archived Decisions only through the explicit lifecycle destinations", () => {
    expect(canTransitionDecision("archived", "draft")).toBe(true);
    expect(canTransitionDecision("archived", "brief_ready")).toBe(true);
  });
});

describe("Decision privacy authorization", () => {
  const ownedDecision = { id: 41, userId: 7, status: "brief_ready" as const };

  it("allows the owner to access their Decision", () => {
    expect(isDecisionOwner(7, ownedDecision)).toBe(true);
  });

  it("denies a different user even when the Decision id is known", () => {
    expect(isDecisionOwner(8, ownedDecision)).toBe(false);
  });

  it("denies access when the database lookup returns no Decision", () => {
    expect(isDecisionOwner(7, null)).toBe(false);
    expect(isDecisionOwner(7, undefined)).toBe(false);
  });

  it("allows an owner to access a child belonging to the same Decision", () => {
    expect(canAccessDecisionChild(7, ownedDecision, { decisionId: 41 })).toBe(true);
  });

  it("denies a child from another Decision even when the parent is owned", () => {
    expect(canAccessDecisionChild(7, ownedDecision, { decisionId: 42 })).toBe(false);
  });

  it("denies a non-owner access to a child of the owned Decision", () => {
    expect(canAccessDecisionChild(8, ownedDecision, { decisionId: 41 })).toBe(false);
  });

  it("denies child access when either record is missing", () => {
    expect(canAccessDecisionChild(7, null, { decisionId: 41 })).toBe(false);
    expect(canAccessDecisionChild(7, ownedDecision, null)).toBe(false);
    expect(canAccessDecisionChild(7, undefined, undefined)).toBe(false);
  });

  it("does not trust a client-supplied actor id embedded in the Decision payload", () => {
    const forgedDecision = { id: 41, userId: 8, status: "brief_ready" as const };
    expect(isDecisionOwner(7, forgedDecision)).toBe(false);
    expect(canAccessDecisionChild(7, forgedDecision, { decisionId: 41 })).toBe(false);
  });
});

describe("Decision analytics privacy", () => {
  it("keeps only the allowlisted categorical fields and opaque id", () => {
    const metadata = toDecisionAnalyticsMetadata({
      decisionId: "decision-opaque-41",
      status: "decided",
      decisionType: "career",
      sentinelCount: 3,
      durationBucket: "5_15m",
      fromStatus: "brief_ready",
      toStatus: "decided",
      question: "Should I accept the offer?",
      context: "Private compensation details",
      recommendation: "Accept it",
      outcome: "Accepted and moved cities",
      email: "person@example.com",
    });

    expect(metadata).toEqual({
      decision_id: "decision-opaque-41",
      status: "decided",
      decision_type: "career",
      sentinel_count: 3,
      duration_bucket: "5_15m",
      from_status: "brief_ready",
      to_status: "decided",
    });
  });

  it("omits optional fields when they are absent", () => {
    expect(
      toDecisionAnalyticsMetadata({
        decisionId: "decision-opaque-42",
        status: "draft",
        decisionType: null,
        sentinelCount: null,
        durationBucket: null,
        fromStatus: null,
        toStatus: null,
      }),
    ).toEqual({ decision_id: "decision-opaque-42", status: "draft" });
  });

  it("never emits private-content or identity keys, even when supplied", () => {
    const metadata = toDecisionAnalyticsMetadata({
      decisionId: "decision-opaque-43",
      status: "completed",
      question: "private question",
      context: "private context",
      recommendation: "private recommendation",
      outcome: "private outcome",
      email: "private@example.com",
    });

    for (const forbiddenKey of ["question", "context", "recommendation", "outcome", "email"]) {
      expect(metadata).not.toHaveProperty(forbiddenKey);
    }
  });
});
