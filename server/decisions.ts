import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "./db";
import {
  decisionActions,
  decisionOptions,
  decisionReviews,
  decisions,
  roundTableReasoning,
  roundTableSessions,
} from "../drizzle/schema";
import {
  canAccessDecisionChild,
  isDecisionOwner,
  transitionDecisionStatus,
  type DecisionStatus,
} from "./decision-domain";
import { validateDecisionBrief } from "./decision-brief";

export class DecisionNotFoundError extends Error {
  constructor() {
    super("Decision not found");
    this.name = "DecisionNotFoundError";
  }
}

export class DecisionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DecisionValidationError";
  }
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

export async function getOwnedDecision(userId: number, uuid: string) {
  const db = await requireDb();
  const [decision] = await db
    .select()
    .from(decisions)
    .where(and(eq(decisions.uuid, uuid), eq(decisions.userId, userId)))
    .limit(1);
  if (!decision || !isDecisionOwner(userId, decision)) throw new DecisionNotFoundError();
  return decision;
}

export async function createDecisionDraft(
  userId: number,
  input: {
    uuid: string;
    title: string;
    question: string;
    context?: string | null;
    decisionType?: string | null;
    deadlineAt?: Date | null;
    options?: Array<{
      label: string;
      description?: string | null;
      pros?: string[];
      cons?: string[];
      riskLevel?: "low" | "medium" | "high";
      sortOrder?: number;
    }>;
  },
) {
  const db = await requireDb();
  const [result] = await db.insert(decisions).values({
    uuid: input.uuid,
    userId,
    title: input.title,
    question: input.question,
    context: input.context ?? null,
    decisionType: input.decisionType ?? null,
    deadlineAt: input.deadlineAt ?? null,
    status: "draft",
  });
  const decisionId = Number((result as { insertId: number }).insertId);

  if (input.options?.length) {
    await db.insert(decisionOptions).values(
      input.options.map((option, index) => ({
        decisionId,
        label: option.label,
        description: option.description ?? null,
        pros: option.pros ?? [],
        cons: option.cons ?? [],
        riskLevel: option.riskLevel ?? null,
        sortOrder: option.sortOrder ?? index,
        source: "user" as const,
      })),
    );
  }

  return getOwnedDecision(userId, input.uuid);
}

export async function listDecisions(
  userId: number,
  input: { status?: DecisionStatus; limit: number; offset: number },
) {
  const db = await requireDb();
  return db
    .select()
    .from(decisions)
    .where(and(eq(decisions.userId, userId), input.status ? eq(decisions.status, input.status) : undefined))
    .orderBy(desc(decisions.updatedAt))
    .limit(input.limit)
    .offset(input.offset);
}

export async function getDecisionAggregate(userId: number, uuid: string) {
  const db = await requireDb();
  const { getAccessibleDecision } = await import("./decision-sharing");
  const { decision, access } = await getAccessibleDecision(userId, uuid);
  const [options, actions, reviews, sessions] = await Promise.all([
    db.select().from(decisionOptions).where(eq(decisionOptions.decisionId, decision.id)).orderBy(asc(decisionOptions.sortOrder)),
    db.select().from(decisionActions).where(eq(decisionActions.decisionId, decision.id)).orderBy(desc(decisionActions.createdAt)),
    db.select().from(decisionReviews).where(eq(decisionReviews.decisionId, decision.id)).orderBy(desc(decisionReviews.createdAt)),
    db.select({ id: roundTableSessions.id, status: roundTableSessions.status, createdAt: roundTableSessions.createdAt, completedAt: roundTableSessions.completedAt })
      .from(roundTableSessions)
      .where(and(eq(roundTableSessions.decisionId, decision.id), eq(roundTableSessions.userId, decision.userId)))
      .orderBy(desc(roundTableSessions.createdAt)),
  ]);
  return { decision, options, actions, reviews, sessions, access };
}

export async function updateDecisionDraft(
  userId: number,
  uuid: string,
  input: {
    title?: string;
    question?: string;
    context?: string | null;
    decisionType?: string | null;
    deadlineAt?: Date | null;
  },
) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  if (decision.status !== "draft") throw new DecisionValidationError("Only draft Decisions can be edited.");
  await db.update(decisions).set({ ...input, updatedAt: new Date() }).where(eq(decisions.id, decision.id));
  return getOwnedDecision(userId, uuid);
}

function transitionPatch(from: DecisionStatus, to: DecisionStatus) {
  const now = new Date();
  const patch: Record<string, unknown> = { status: to, updatedAt: now };
  if (to === "decided") patch.decidedAt = now;
  if (to === "completed") patch.completedAt = now;
  if (to === "archived") patch.archivedAt = now;
  if (from === "archived" && to !== "archived") patch.archivedAt = null;
  return patch;
}

export async function transitionDecision(userId: number, uuid: string, to: DecisionStatus) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  transitionDecisionStatus(decision.status, to);
  await db.update(decisions).set(transitionPatch(decision.status, to)).where(eq(decisions.id, decision.id));
  return getOwnedDecision(userId, uuid);
}

export async function restoreDecision(userId: number, uuid: string) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  if (decision.status !== "archived") throw new DecisionValidationError("Only archived Decisions can be restored.");
  const nextStatus: DecisionStatus = decision.briefJson ? "brief_ready" : "draft";
  transitionDecisionStatus(decision.status, nextStatus);
  await db.update(decisions).set(transitionPatch(decision.status, nextStatus)).where(eq(decisions.id, decision.id));
  return getOwnedDecision(userId, uuid);
}

export async function beginDecisionDeliberation(userId: number, uuid: string) {
  return transitionDecision(userId, uuid, "deliberating");
}

export async function linkRoundTableSession(userId: number, uuid: string, sessionId: number) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  const [session] = await db
    .select({ id: roundTableSessions.id, userId: roundTableSessions.userId, decisionId: roundTableSessions.decisionId })
    .from(roundTableSessions)
    .where(and(eq(roundTableSessions.id, sessionId), eq(roundTableSessions.userId, userId)))
    .limit(1);
  if (!session || session.userId !== userId) throw new DecisionNotFoundError();
  if (session.decisionId && session.decisionId !== decision.id) {
    throw new DecisionValidationError("Round Table session is already linked to another Decision.");
  }
  await db.update(roundTableSessions).set({ decisionId: decision.id }).where(eq(roundTableSessions.id, sessionId));
  return getOwnedDecision(userId, uuid);
}

export async function markDeliberationComplete(userId: number, uuid: string, brief?: Record<string, unknown> | null) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  if (decision.status !== "deliberating") throw new DecisionValidationError("Decision is not being deliberated.");
  if (!brief) throw new DecisionValidationError("A validated Decision Brief is required.");

  const optionRows = await db
    .select({ id: decisionOptions.id })
    .from(decisionOptions)
    .where(eq(decisionOptions.decisionId, decision.id));
  const [session] = await db
    .select({ id: roundTableSessions.id })
    .from(roundTableSessions)
    .where(and(eq(roundTableSessions.decisionId, decision.id), eq(roundTableSessions.userId, userId)))
    .orderBy(desc(roundTableSessions.createdAt))
    .limit(1);
  if (!session) throw new DecisionValidationError("A linked Round Table session is required.");
  const participantRows = await db
    .select({ sentinelId: roundTableReasoning.sentinelId })
    .from(roundTableReasoning)
    .where(eq(roundTableReasoning.sessionId, session.id));
  const validatedBrief = validateDecisionBrief(
    brief,
    optionRows.map((option) => option.id),
    participantRows.map((participant) => participant.sentinelId),
  );
  await db.update(decisions).set({
    status: "brief_ready",
    recommendation: validatedBrief.recommendation.rationale,
    recommendationOptionId: validatedBrief.recommendation.optionId ?? null,
    confidenceScore: validatedBrief.recommendation.confidence,
    minorityOpinion: validatedBrief.minorityOpinion ?? null,
    keyRisks: Array.from(new Set(validatedBrief.options.flatMap((option) => option.risks))),
    tradeoffs: Array.from(new Set(validatedBrief.options.flatMap((option) => option.conditionsForSuccess))),
    briefJson: validatedBrief,
    briefVersion: 1,
    updatedAt: new Date(),
  }).where(eq(decisions.id, decision.id));
  return getOwnedDecision(userId, uuid);
}

/**
 * Rebuild a Brief from the latest completed linked Round Table. This path is
 * intentionally separate from roundTable.start: it never runs Sentinels and
 * never reserves a Free Round Table allowance.
 */
export async function rebuildDecisionBriefFromStoredSession(userId: number, uuid: string) {
  const aggregate = await getDecisionAggregate(userId, uuid);
  if (aggregate.decision.status !== "deliberating") {
    throw new DecisionValidationError("A Decision Brief can only be rebuilt while the Decision is in deliberation.");
  }

  const session = aggregate.sessions.find((candidate) => candidate.status === "completed");
  if (!session) {
    throw new DecisionValidationError("A completed linked Round Table session is required to build the Brief.");
  }

  const { getRoundTableSession } = await import("./roundtable");
  const storedResult = await getRoundTableSession(session.id, userId);
  if (!storedResult) throw new DecisionNotFoundError();

  const { buildDecisionBrief } = await import("./decision-brief");
  const brief = await buildDecisionBrief(aggregate.decision, storedResult, aggregate.options);
  return markDeliberationComplete(userId, uuid, brief);
}

export async function chooseDecisionOption(
  userId: number,
  uuid: string,
  input: { optionId: number; choiceReason?: string | null; expectedOutcome?: string | null; nextReviewAt?: Date | null },
) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  if (decision.status !== "brief_ready") throw new DecisionValidationError("An option can only be chosen from a ready Decision Brief.");
  const [option] = await db.select().from(decisionOptions).where(and(eq(decisionOptions.id, input.optionId), eq(decisionOptions.decisionId, decision.id))).limit(1);
  if (!option || !canAccessDecisionChild(userId, decision, option)) throw new DecisionNotFoundError();

  const now = new Date();
  await db.update(decisions).set({
    chosenOptionId: option.id,
    choiceReason: input.choiceReason ?? null,
    expectedOutcome: input.expectedOutcome ?? null,
    nextReviewAt: input.nextReviewAt ?? null,
    status: "decided",
    decidedAt: now,
    updatedAt: now,
  }).where(eq(decisions.id, decision.id));
  return getOwnedDecision(userId, uuid);
}

export async function addDecisionAction(userId: number, uuid: string, description: string, dueAt?: Date | null) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  if (decision.status !== "decided" && decision.status !== "in_progress") {
    throw new DecisionValidationError("Actions can only be added after a Decision is chosen.");
  }
  const [result] = await db.insert(decisionActions).values({ decisionId: decision.id, description, dueAt: dueAt ?? null, status: "open" });
  if (decision.status === "decided") {
    await db.update(decisions).set({ status: "in_progress", updatedAt: new Date() }).where(eq(decisions.id, decision.id));
  }
  return { actionId: Number((result as { insertId: number }).insertId), decision: await getOwnedDecision(userId, uuid) };
}

export async function completeDecisionAction(userId: number, uuid: string, actionId: number) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  const [action] = await db.select().from(decisionActions).where(and(eq(decisionActions.id, actionId), eq(decisionActions.decisionId, decision.id))).limit(1);
  if (!action || !canAccessDecisionChild(userId, decision, action)) throw new DecisionNotFoundError();
  await db.update(decisionActions).set({ status: "completed", completedAt: new Date(), updatedAt: new Date() }).where(eq(decisionActions.id, actionId));
  return getDecisionAggregate(userId, uuid);
}

export async function recordDecisionReview(
  userId: number,
  uuid: string,
  input: { reviewType: "scheduled" | "manual" | "action_completed"; outcome: string; result?: "better" | "as_expected" | "worse" | "unclear"; lesson?: string | null; confidenceAfter?: number | null },
) {
  const db = await requireDb();
  const decision = await getOwnedDecision(userId, uuid);
  if (decision.status !== "review_due" && decision.status !== "in_progress" && decision.status !== "decided") {
    throw new DecisionValidationError("This Decision is not ready for a review.");
  }
  await db.insert(decisionReviews).values({ decisionId: decision.id, ...input, lesson: input.lesson ?? null, confidenceAfter: input.confidenceAfter ?? null });
  await db.update(decisions).set({
    status: "completed",
    actualOutcome: input.outcome,
    learningSummary: input.lesson ?? null,
    completedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(decisions.id, decision.id));
  return getDecisionAggregate(userId, uuid);
}
