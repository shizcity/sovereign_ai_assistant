import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDb } = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => ({ getDb }));
vi.mock("./decisions", () => ({
  DecisionNotFoundError: class DecisionNotFoundError extends Error {},
  getOwnedDecision: vi.fn(async () => ({ id: 41, uuid: "owned-uuid", userId: 7, status: "brief_ready" })),
}));

import { getAccessibleDecision, acceptDecisionShare } from "./decision-sharing";
import { DecisionNotFoundError } from "./decisions";

function makeDb(selectResults: unknown[]) {
  const queue = [...selectResults];
  const builder = {
    from: () => builder,
    innerJoin: () => builder,
    where: () => builder,
    orderBy: () => builder,
    limit: async () => queue.shift(),
  };
  return {
    select: () => builder,
    update: () => ({ set: () => ({ where: async () => ({ affectedRows: 1 }) }) }),
  };
}

describe("Decision Viewer sharing authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns owner access for the owner and never downgrades it to Viewer", async () => {
    const decision = { id: 41, uuid: "owned-uuid", userId: 7, status: "brief_ready" };
    getDb.mockResolvedValue(makeDb([[decision]]));
    await expect(getAccessibleDecision(7, "owned-uuid")).resolves.toEqual({ decision, access: "owner" });
  });

  it("returns Viewer access only for an active share", async () => {
    const decision = { id: 41, uuid: "shared-uuid", userId: 7, status: "brief_ready" };
    getDb.mockResolvedValue(makeDb([[], [{ decision }]]));
    await expect(getAccessibleDecision(8, "shared-uuid")).resolves.toEqual({ decision, access: "viewer" });
  });

  it("does not reveal an unshared or revoked Decision", async () => {
    getDb.mockResolvedValue(makeDb([[], []]));
    await expect(getAccessibleDecision(8, "private-uuid")).rejects.toBeInstanceOf(DecisionNotFoundError);
  });

  it("accepts an invitation only when the authenticated email matches", async () => {
    const share = { id: 3, decisionId: 41, viewerEmail: "viewer@example.com", inviteToken: "a".repeat(24), status: "pending" };
    getDb.mockResolvedValue(makeDb([[{ email: "viewer@example.com" }], [share], [{ uuid: "shared-uuid" }]]));
    await expect(acceptDecisionShare(8, share.inviteToken)).resolves.toEqual({ decisionUuid: "shared-uuid" });
  });

  it("rejects an invitation addressed to another email without activating it", async () => {
    const share = { id: 3, decisionId: 41, viewerEmail: "right-person@example.com", inviteToken: "b".repeat(24), status: "pending" };
    getDb.mockResolvedValue(makeDb([[{ email: "wrong-person@example.com" }], [share]]));
    await expect(acceptDecisionShare(8, share.inviteToken)).rejects.toBeInstanceOf(DecisionNotFoundError);
  });

  it("rejects revoked invitations", async () => {
    const share = { id: 3, decisionId: 41, viewerEmail: "viewer@example.com", inviteToken: "c".repeat(24), status: "revoked" };
    getDb.mockResolvedValue(makeDb([[{ email: "viewer@example.com" }], [share]]));
    await expect(acceptDecisionShare(8, share.inviteToken)).rejects.toBeInstanceOf(DecisionNotFoundError);
  });
});
