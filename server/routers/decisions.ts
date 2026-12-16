import { z } from "zod";
import { TRPCError, protectedProcedure, router } from "../_core/trpc";
import {
  addDecisionAction,
  beginDecisionDeliberation,
  chooseDecisionOption,
  completeDecisionAction,
  createDecisionDraft,
  getDecisionAggregate,
  linkRoundTableSession,
  listDecisions,
  markDeliberationComplete,
  rebuildDecisionBriefFromStoredSession,
  recordDecisionReview,
  restoreDecision,
  transitionDecision,
  updateDecisionDraft,
} from "../decisions";
import { InvalidDecisionTransitionError } from "../decision-domain";
import { DecisionBriefValidationError } from "../decision-brief";
import {
  acceptDecisionShare,
  createDecisionShare,
  listOwnedDecisionShares,
  listSharedDecisions,
  revokeDecisionShare,
  DecisionShareValidationError,
} from "../decision-sharing";

const decisionUuid = z.string().uuid();
const status = z.enum([
  "draft",
  "deliberating",
  "brief_ready",
  "decided",
  "in_progress",
  "review_due",
  "completed",
  "archived",
]);

function mapDecisionError(error: unknown): never {
  if (error instanceof InvalidDecisionTransitionError) {
    throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
  }
  if (error instanceof Error && (error.name === "DecisionNotFoundError" || error.message === "Decision not found")) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Decision not found" });
  }
  if (error instanceof Error && error.name === "DecisionValidationError") {
    throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
  }
  if (error instanceof DecisionBriefValidationError) {
    throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
  }
  if (error instanceof DecisionShareValidationError) {
    throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
  }
  if (error instanceof Error && error.message === "Database not available") {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
  }
  throw error;
}

async function run<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    return mapDecisionError(error);
  }
}

const optionInput = z.object({
  label: z.string().trim().min(1).max(180),
  description: z.string().max(5000).nullable().optional(),
  pros: z.array(z.string().max(1000)).max(20).optional(),
  cons: z.array(z.string().max(1000)).max(20).optional(),
  riskLevel: z.enum(["low", "medium", "high"]).optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
});

export const decisionsRouter = router({
  createDraft: protectedProcedure
    .input(z.object({
      title: z.string().trim().min(1).max(180),
      question: z.string().trim().min(10).max(5000),
      context: z.string().max(10000).nullable().optional(),
      decisionType: z.string().trim().max(48).nullable().optional(),
      deadlineAt: z.coerce.date().nullable().optional(),
      options: z.array(optionInput).max(6).optional(),
    }))
    .mutation(({ ctx, input }) => run(() => createDecisionDraft(ctx.user.id, { ...input, uuid: crypto.randomUUID() }))),

  list: protectedProcedure
    .input(z.object({
      status: status.optional(),
      limit: z.number().int().min(1).max(100).default(25),
      offset: z.number().int().min(0).default(0),
    }).default({ limit: 25, offset: 0 }))
    .query(({ ctx, input }) => run(() => listDecisions(ctx.user.id, input))),

  get: protectedProcedure
    .input(z.object({ uuid: decisionUuid }))
    .query(({ ctx, input }) => run(() => getDecisionAggregate(ctx.user.id, input.uuid))),

  updateDraft: protectedProcedure
    .input(z.object({
      uuid: decisionUuid,
      title: z.string().trim().min(1).max(180).optional(),
      question: z.string().trim().min(10).max(5000).optional(),
      context: z.string().max(10000).nullable().optional(),
      decisionType: z.string().trim().max(48).nullable().optional(),
      deadlineAt: z.coerce.date().nullable().optional(),
    }))
    .mutation(({ ctx, input }) => {
      const { uuid, ...patch } = input;
      return run(() => updateDecisionDraft(ctx.user.id, uuid, patch));
    }),

  beginDeliberation: protectedProcedure
    .input(z.object({ uuid: decisionUuid }))
    .mutation(({ ctx, input }) => run(() => beginDecisionDeliberation(ctx.user.id, input.uuid))),

  linkRoundTable: protectedProcedure
    .input(z.object({ uuid: decisionUuid, sessionId: z.number().int().positive() }))
    .mutation(({ ctx, input }) => run(() => linkRoundTableSession(ctx.user.id, input.uuid, input.sessionId))),

  markDeliberationComplete: protectedProcedure
    .input(z.object({ uuid: decisionUuid, brief: z.record(z.string(), z.unknown()).nullable().optional() }))
    .mutation(({ ctx, input }) => run(() => markDeliberationComplete(ctx.user.id, input.uuid, input.brief))),

  rebuildBrief: protectedProcedure
    .input(z.object({ uuid: decisionUuid }))
    .mutation(({ ctx, input }) => run(() => rebuildDecisionBriefFromStoredSession(ctx.user.id, input.uuid))),

  transition: protectedProcedure
    .input(z.object({ uuid: decisionUuid, to: status }))
    .mutation(({ ctx, input }) => run(() => transitionDecision(ctx.user.id, input.uuid, input.to))),

  choose: protectedProcedure
    .input(z.object({
      uuid: decisionUuid,
      optionId: z.number().int().positive(),
      choiceReason: z.string().max(5000).nullable().optional(),
      expectedOutcome: z.string().max(5000).nullable().optional(),
      nextReviewAt: z.coerce.date().nullable().optional(),
    }))
    .mutation(({ ctx, input }) => {
      const { uuid, ...choice } = input;
      return run(() => chooseDecisionOption(ctx.user.id, uuid, choice));
    }),

  addAction: protectedProcedure
    .input(z.object({ uuid: decisionUuid, description: z.string().trim().min(1).max(500), dueAt: z.coerce.date().nullable().optional() }))
    .mutation(({ ctx, input }) => run(() => addDecisionAction(ctx.user.id, input.uuid, input.description, input.dueAt))),

  completeAction: protectedProcedure
    .input(z.object({ uuid: decisionUuid, actionId: z.number().int().positive() }))
    .mutation(({ ctx, input }) => run(() => completeDecisionAction(ctx.user.id, input.uuid, input.actionId))),

  recordReview: protectedProcedure
    .input(z.object({
      uuid: decisionUuid,
      reviewType: z.enum(["scheduled", "manual", "action_completed"]),
      outcome: z.string().trim().min(1).max(10000),
      result: z.enum(["better", "as_expected", "worse", "unclear"]).optional(),
      lesson: z.string().max(10000).nullable().optional(),
      confidenceAfter: z.number().min(0).max(1).nullable().optional(),
    }))
    .mutation(({ ctx, input }) => {
      const { uuid, ...review } = input;
      return run(() => recordDecisionReview(ctx.user.id, uuid, review));
    }),

  archive: protectedProcedure
    .input(z.object({ uuid: decisionUuid }))
    .mutation(({ ctx, input }) => run(() => transitionDecision(ctx.user.id, input.uuid, "archived"))),

  restore: protectedProcedure
    .input(z.object({ uuid: decisionUuid }))
    .mutation(({ ctx, input }) => run(() => restoreDecision(ctx.user.id, input.uuid))),

  sharedList: protectedProcedure
    .query(({ ctx }) => run(() => listSharedDecisions(ctx.user.id))),

  shares: router({
    list: protectedProcedure
      .input(z.object({ uuid: decisionUuid }))
      .query(({ ctx, input }) => run(() => listOwnedDecisionShares(ctx.user.id, input.uuid))),
    create: protectedProcedure
      .input(z.object({ uuid: decisionUuid, viewerEmail: z.string().trim().email().max(320) }))
      .mutation(({ ctx, input }) => run(() => createDecisionShare(ctx.user.id, input.uuid, input.viewerEmail))),
    revoke: protectedProcedure
      .input(z.object({ uuid: decisionUuid, shareId: z.number().int().positive() }))
      .mutation(({ ctx, input }) => run(() => revokeDecisionShare(ctx.user.id, input.uuid, input.shareId))),
    accept: protectedProcedure
      .input(z.object({ inviteToken: z.string().min(20).max(128) }))
      .mutation(({ ctx, input }) => run(() => acceptDecisionShare(ctx.user.id, input.inviteToken))),
  }),
});
