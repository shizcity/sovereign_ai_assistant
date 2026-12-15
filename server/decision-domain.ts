export const DECISION_STATUSES = [
  "draft",
  "deliberating",
  "brief_ready",
  "decided",
  "in_progress",
  "review_due",
  "completed",
  "archived",
] as const;

export type DecisionStatus = (typeof DECISION_STATUSES)[number];

const transitions: Record<DecisionStatus, readonly DecisionStatus[]> = {
  draft: ["deliberating", "archived"],
  deliberating: ["brief_ready", "draft", "archived"],
  brief_ready: ["deliberating", "decided", "archived"],
  decided: ["in_progress", "review_due", "archived"],
  in_progress: ["review_due", "completed", "archived"],
  review_due: ["in_progress", "completed", "archived"],
  completed: ["in_progress", "archived"],
  archived: ["draft", "brief_ready", "decided", "in_progress", "completed"],
};

export class InvalidDecisionTransitionError extends Error {
  readonly code = "INVALID_DECISION_TRANSITION" as const;

  constructor(public readonly from: DecisionStatus, public readonly to: DecisionStatus) {
    super(`Decision cannot transition from ${from} to ${to}.`);
    this.name = "InvalidDecisionTransitionError";
  }
}

export function canTransitionDecision(from: DecisionStatus, to: DecisionStatus): boolean {
  return transitions[from].includes(to);
}

export function transitionDecisionStatus(from: DecisionStatus, to: DecisionStatus): DecisionStatus {
  if (!canTransitionDecision(from, to)) {
    throw new InvalidDecisionTransitionError(from, to);
  }
  return to;
}

export function allowedDecisionTransitions(from: DecisionStatus): readonly DecisionStatus[] {
  return transitions[from];
}

export type DecisionResource = {
  id: number;
  userId: number;
  status: DecisionStatus;
};

export type DecisionChildResource = {
  decisionId: number;
};

/** Authorization must be evaluated from the server-loaded resource, never client input. */
export function isDecisionOwner(actorUserId: number, decision: Pick<DecisionResource, "userId"> | null | undefined): boolean {
  return Boolean(decision && actorUserId === decision.userId);
}

/** A child is accessible only when both the aggregate and child belong to the requester's scope. */
export function canAccessDecisionChild(
  actorUserId: number,
  decision: Pick<DecisionResource, "id" | "userId"> | null | undefined,
  child: DecisionChildResource | null | undefined,
): boolean {
  return Boolean(
    decision &&
      child &&
      isDecisionOwner(actorUserId, decision) &&
      child.decisionId === decision.id,
  );
}

export type DecisionAnalyticsInput = {
  decisionId: string;
  status: DecisionStatus;
  decisionType?: string | null;
  sentinelCount?: number | null;
  durationBucket?: "under_1m" | "1_5m" | "5_15m" | "over_15m" | null;
  fromStatus?: DecisionStatus | null;
  toStatus?: DecisionStatus | null;
  question?: string;
  context?: string;
  recommendation?: string;
  outcome?: string;
  email?: string;
};

/** Allowlist analytics metadata. Decision content and identity fields are intentionally dropped. */
export function toDecisionAnalyticsMetadata(input: DecisionAnalyticsInput): Record<string, string | number> {
  const metadata: Record<string, string | number> = {
    decision_id: input.decisionId,
    status: input.status,
  };

  if (input.decisionType) metadata.decision_type = input.decisionType;
  if (typeof input.sentinelCount === "number") metadata.sentinel_count = input.sentinelCount;
  if (input.durationBucket) metadata.duration_bucket = input.durationBucket;
  if (input.fromStatus) metadata.from_status = input.fromStatus;
  if (input.toStatus) metadata.to_status = input.toStatus;

  return metadata;
}
